import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { zambiaYear } from "@/lib/graduate-rules";
import { prisma } from "@/lib/prisma";
import { BodyTooLargeError, readLimitedBody } from "@/lib/read-limited-body";
import { deleteR2Object, uploadR2Object } from "@/lib/r2";
import { takeRateLimit } from "@/lib/rate-limit";
import { MAX_STATUS_FILES, STATUS_REQUESTS_PER_HOUR, allowedTargets, parseStatusNote, reminderDue, statusEvidenceKeyFor, validateStatusRequest } from "@/lib/status-change-rules";
import { MAX_FILE_BYTES, isEvidenceKind, sniffContentType, type AllowedType, type EvidenceKind } from "@/lib/verification-evidence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO_STORE = { "Cache-Control": "no-store" };
const fail = (error: string, status: number, extra: Record<string, string> = {}) => NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...extra } });

const REQUEST_SELECT = {
  id: true, toStatus: true, graduationYear: true, note: true, state: true, decisionReason: true, reviewedAt: true, createdAt: true,
  evidence: { select: { id: true, kind: true, contentType: true, sizeBytes: true }, orderBy: { createdAt: "asc" as const } },
};

/** The student's current status, what they may ask for, any open request and the last rejection. */
export async function GET() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id;
    if (!userId) return fail("You must be signed in.", 401);
    const profile = await prisma.studentProfile.findUnique({
      where: { userId },
      select: { id: true, status: true, graduationYear: true, statusRequests: { orderBy: { createdAt: "desc" }, take: 5, select: REQUEST_SELECT } },
    });
    if (!profile) return fail("Student profile not found.", 404);

    const pending = profile.statusRequests.find((item) => item.state === "PENDING") ?? null;
    // Only the most recent request matters: a newer request replaces an older rejection.
    const latest = profile.statusRequests.find((item) => item.state !== "WITHDRAWN") ?? null;
    const rejected = !pending && latest?.state === "REJECTED" ? latest : null;
    const iso = (value: Date | null) => (value ? value.toISOString() : null);
    return NextResponse.json({
      status: profile.status,
      graduationYear: profile.graduationYear,
      targets: pending ? [] : allowedTargets(profile.status),
      reminder: !pending && reminderDue(profile.status, profile.graduationYear, new Date()),
      pending: pending ? { id: pending.id, toStatus: pending.toStatus, graduationYear: pending.graduationYear, note: pending.note, createdAt: pending.createdAt.toISOString(), documents: pending.evidence } : null,
      rejected: rejected ? { toStatus: rejected.toStatus, graduationYear: rejected.graduationYear, reason: rejected.decisionReason, reviewedAt: iso(rejected.reviewedAt) } : null,
    }, { headers: NO_STORE });
  } catch (error) {
    console.error("GET /api/student/status-request failed:", error);
    return fail("We could not load your status.", 500);
  }
}

/** Sends a request with its proof (multipart: toStatus, graduationYear, note, then one `kind` and one `file` for each document). */
export async function POST(request: Request) {
  const uploaded: string[] = [];
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id;
    if (!userId) return fail("You must be signed in.", 401);
    const rate = takeRateLimit(`status-request:${userId}`, { limit: STATUS_REQUESTS_PER_HOUR, windowMs: 3_600_000 });
    if (!rate.allowed) return fail("You have sent several requests in the last hour. Try again later.", 429, { "Retry-After": String(rate.retryAfterSeconds) });

    // Count the bytes as they arrive, so an upload with no (or a false) Content-Length cannot fill memory.
    let form: FormData;
    try {
      const raw = await readLimitedBody(request, MAX_STATUS_FILES * MAX_FILE_BYTES + 300 * 1024);
      form = await new Response(raw as unknown as BodyInit, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData();
    } catch (error) {
      if (error instanceof BodyTooLargeError) return fail("Those files are too large. Each file can be up to 5 MB.", 413);
      return fail("Send the request as a file upload.", 400);
    }

    const files = form.getAll("file");
    const kindValues = form.getAll("kind");
    if (files.length !== kindValues.length) return fail("Choose which document each file is.", 400);
    const kinds: EvidenceKind[] = [];
    for (const value of kindValues) {
      if (!isEvidenceKind(value)) return fail("Choose which document each file is.", 400);
      kinds.push(value);
    }
    const note = parseStatusNote(form.get("note"));
    if (!note.ok) return fail(note.error, 400);
    const yearText = form.get("graduationYear");
    const graduationYear = typeof yearText === "string" && /^\d{4}$/.test(yearText.trim()) ? Number(yearText.trim()) : null;

    const profile = await prisma.studentProfile.findUnique({ where: { userId }, select: { id: true, status: true, statusRequests: { where: { state: "PENDING" }, select: { id: true }, take: 1 } } });
    if (!profile) return fail("Student profile not found.", 404);
    if (profile.statusRequests.length > 0) return fail("You already have a request waiting for review.", 409);

    const checked = validateStatusRequest({ from: profile.status, target: form.get("toStatus"), graduationYear, kinds, currentYear: zambiaYear(new Date()) });
    if (!checked.ok) return fail(checked.error, 400);

    // Read and check every file before storing any of them.
    const prepared: { id: string; kind: EvidenceKind; type: AllowedType; bytes: Uint8Array; sha256: string }[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      if (!(file instanceof File) || file.size === 0) return fail("Choose a file for each document.", 400);
      if (file.size > MAX_FILE_BYTES) return fail("That file is too large. The limit is 5 MB.", 413);
      const bytes = new Uint8Array(await file.arrayBuffer());
      // The real file type comes from its contents, not from its name or what the browser says.
      const type = sniffContentType(bytes);
      if (!type) return fail("Upload a JPG, PNG, WebP or PDF file.", 400);
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      if (prepared.some((item) => item.sha256 === sha256)) return fail("You uploaded the same file twice.", 400);
      prepared.push({ id: randomUUID(), kind: kinds[i], type, bytes, sha256 });
    }

    for (const item of prepared) {
      const key = statusEvidenceKeyFor(profile.id, item.id, item.type);
      await uploadR2Object(key, item.bytes, item.type);
      uploaded.push(key);
    }

    try {
      const created = await prisma.studentStatusRequest.create({
        data: {
          studentProfileId: profile.id, userId, fromStatus: profile.status, toStatus: checked.value.target, graduationYear: checked.value.graduationYear,
          note: note.value, openKey: profile.id,
          evidence: { create: prepared.map((item, index) => ({ id: item.id, kind: item.kind, storageKey: uploaded[index], contentType: item.type, sizeBytes: item.bytes.length, sha256: item.sha256 })) },
        },
        select: { id: true },
      });
      return NextResponse.json({ id: created.id }, { status: 201, headers: NO_STORE });
    } catch (error) {
      // A second request sent at the same moment hits the one-open-request key.
      if (typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002") {
        await removeUploads(uploaded);
        return fail("You already have a request waiting for review.", 409);
      }
      throw error;
    }
  } catch (error) {
    await removeUploads(uploaded);
    console.error("POST /api/student/status-request failed:", error);
    return fail("We could not send your request. Try again.", 500);
  }
}

/** Withdraws the open request and deletes its documents. */
export async function DELETE() {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    const userId = session?.user?.id;
    if (!userId) return fail("You must be signed in.", 401);
    const open = await prisma.studentStatusRequest.findFirst({ where: { userId, state: "PENDING" }, select: { id: true, evidence: { select: { id: true, storageKey: true } } } });
    if (!open) return fail("You have no request waiting for review.", 404);

    // Only a request that is still open can be withdrawn; a decision made a moment earlier wins.
    const done = await prisma.$transaction(async (tx) => {
      const result = await tx.studentStatusRequest.updateMany({ where: { id: open.id, state: "PENDING" }, data: { state: "WITHDRAWN", openKey: null } });
      if (result.count === 0) return false;
      // If a file cannot be deleted right now, the clean-up script removes it.
      await tx.studentStatusEvidence.updateMany({ where: { requestId: open.id }, data: { purgeAfter: new Date() } });
      return true;
    });
    if (!done) return fail("This request has already been decided.", 409);

    for (const item of open.evidence) {
      try {
        await deleteR2Object(item.storageKey);
        await prisma.studentStatusEvidence.deleteMany({ where: { id: item.id } });
      } catch (error) {
        console.error("Could not delete a withdrawn document now; the clean-up script will:", error);
      }
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  } catch (error) {
    console.error("DELETE /api/student/status-request failed:", error);
    return fail("We could not withdraw your request. Try again.", 500);
  }
}

async function removeUploads(keys: string[]) {
  for (const key of keys) await deleteR2Object(key).catch((cleanup) => console.error("Could not remove an unused document:", cleanup));
}
