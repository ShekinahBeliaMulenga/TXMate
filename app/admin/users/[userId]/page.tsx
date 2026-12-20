import Link from "next/link";
import { notFound } from "next/navigation";
import AnonymiseCard from "@/components/admin/anonymise-card";
import AccountStatusCard from "@/components/admin/account-status-card";
import AdminPage from "@/components/admin/admin-page";
import { Badge, EmptyState, Panel } from "@/components/admin/admin-ui";
import { AUDIT_ACTION_LABEL, auditTone } from "@/lib/admin/audit-types";
import { requireAdminPage } from "@/lib/admin/guard";
import { statusLabel } from "@/lib/admin/ops-types";
import { roleHasPermission } from "@/lib/admin/permissions";
import { getUserDetail } from "@/lib/admin/users";
import type { Tally } from "@/lib/admin/user-activity";

export const dynamic = "force-dynamic";

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const WHEN_YEAR = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A label and a value on one line. */
function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-2.5 text-[13px]">
      <dt className="text-[#6d6260]">{label}</dt>
      <dd className="text-right font-medium tabular-nums text-[#1f1a17]">{value}</dd>
    </div>
  );
}

const count = (tally: Tally, key: string) => tally.byKey[key] ?? 0;
const rating = (value: number | null) => (value === null ? "None yet" : `${value.toFixed(1)} out of 5`);

export default async function AdminUserDetailPage({ params }: { params: Promise<{ userId: string }> }) {
  const admin = await requireAdminPage("users:view");
  const { userId } = await params;
  const user = userId.length <= 100 ? await getUserDetail(admin, userId) : null;
  if (!user) notFound();
  const canChange = roleHasPermission(admin.role, "users:suspend") && user.id !== admin.userId;

  return (
    <AdminPage
      title={user.name}
      description={`${user.email} · ${user.university} · Joined ${DATE.format(new Date(user.createdAt))}`}
      width="4xl"
      crumbs={[{ label: "Users", href: "/admin/users" }, { label: user.name }]}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-4">
        <Panel title="Accounts" className="divide-y divide-[#eee9e3]">
          {user.student ? (
            <AccountStatusCard
              userId={user.id}
              scope="STUDENT"
              title="Student account"
              status={user.student.status}
              detail={`${user.student.studentId} · ${user.student.programme}`}
              canChange={canChange}
              suspendEffect="They are signed out everywhere and can’t sign in, book or request sessions until reactivated."
            />
          ) : null}
          {user.mate ? (
            <AccountStatusCard
              userId={user.id}
              scope="MATE"
              title="Academic Mate profile"
              status={user.mate.status}
              detail={user.mate.headline ?? `Verification: ${user.mate.verification.toLowerCase()}`}
              canChange={canChange}
              suspendEffect="The profile is hidden from students and can’t receive new requests. They can still sign in."
            />
          ) : null}
          {user.mate && roleHasPermission(admin.role, "verification:review") ? (
            <div className="p-4">
              <Link href={`/admin/academic-mates/${user.mate.profileId}`} className="text-sm font-semibold text-[#7d1f2a] hover:underline">Open verification record</Link>
            </div>
          ) : null}
          {user.anonymised ? <p className="p-4 text-[13px] text-[#6b635d]">This account has been anonymised. Its personal details are gone.</p> : roleHasPermission(admin.role, "users:anonymise") && user.id !== admin.userId ? <AnonymiseCard userId={user.id} email={user.email} name={user.name} /> : null}
        </Panel>

        <div className="space-y-4">
          {user.activity.student ? (
            <Panel title="As a student">
              <dl className="divide-y divide-[#eee9e3]">
                <Fact label="Sessions booked" value={user.activity.student.sessions.total} />
                <Fact label="Completed" value={count(user.activity.student.sessions, "COMPLETED")} />
                <Fact label="No show" value={count(user.activity.student.sessions, "NO_SHOW")} />
                <Fact label="Cancelled" value={count(user.activity.student.sessions, "CANCELLED")} />
                <Fact label="Requests sent" value={user.activity.student.requests.total} />
                <Fact label="Declined" value={count(user.activity.student.requests, "DECLINED")} />
                <Fact label="Reviews written" value={user.activity.student.reviewsWritten.count} />
                <Fact label="Average rating given" value={rating(user.activity.student.reviewsWritten.average)} />
              </dl>
            </Panel>
          ) : null}
          {user.activity.mate ? (
            <Panel title="As an Academic Mate">
              <dl className="divide-y divide-[#eee9e3]">
                <Fact label="Sessions taught" value={user.activity.mate.sessions.total} />
                <Fact label="Completed" value={count(user.activity.mate.sessions, "COMPLETED")} />
                <Fact label="No show" value={count(user.activity.mate.sessions, "NO_SHOW")} />
                <Fact label="Cancelled" value={count(user.activity.mate.sessions, "CANCELLED")} />
                <Fact label="Requests received" value={user.activity.mate.requests.total} />
                <Fact label="Declined" value={count(user.activity.mate.requests, "DECLINED")} />
                <Fact label="Reviews received" value={user.activity.mate.reviewsReceived.count} />
                <Fact label="Average rating" value={rating(user.activity.mate.reviewsReceived.average)} />
                {user.activity.mate.reviewsReceived.hidden > 0 ? <Fact label="Reviews hidden by an admin" value={user.activity.mate.reviewsReceived.hidden} /> : null}
              </dl>
            </Panel>
          ) : null}
          <Panel title="Recent sessions">
            {user.activity.recentSessions.length === 0 ? (
              <EmptyState icon="audit" title="No sessions yet" />
            ) : (
              <ul className="divide-y divide-[#eee9e3]">
                {user.activity.recentSessions.map((session) => (
                  <li key={session.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#1f1a17]">{session.course}</p>
                      <p className="text-xs text-[#7a6f6a]">{session.role === "STUDENT" ? "With" : "Taught"} {session.otherName} · {WHEN_YEAR.format(new Date(session.start))}</p>
                    </div>
                    <span className="text-[13px] text-[#3a332f]">{session.state}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        </div>

        <div className="min-w-0 space-y-4">
        <Panel title="Sign-in">
          <dl><Fact label="Last signed in" value={user.activity.lastSignInAt ? WHEN_YEAR.format(new Date(user.activity.lastSignInAt)) : "Never"} /></dl>
        </Panel>

        {user.activity.mate && roleHasPermission(admin.role, "verification:review") ? (
          <Panel title="Verification history">
            {user.activity.mate.verifications.length === 0 ? (
              <EmptyState icon="audit" title="No verification records" />
            ) : (
              <ul className="divide-y divide-[#eee9e3]">
                {user.activity.mate.verifications.map((item) => (
                  <li key={item.id} className="px-4 py-3">
                    <p className="text-[13px] font-medium text-[#1f1a17]">{statusLabel(item.status)}</p>
                    {item.notes ? <p className="mt-0.5 whitespace-pre-wrap break-words text-[13px] text-[#6d6260]">{item.notes}</p> : null}
                    <p className="mt-0.5 text-xs text-[#7a6f6a]">{WHEN_YEAR.format(new Date(item.reviewedAt ?? item.createdAt))}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        ) : null}

        {user.activity.student && user.activity.student.statusRequests.length > 0 ? (
          <Panel title="Status change requests">
            <ul className="divide-y divide-[#eee9e3]">
              {user.activity.student.statusRequests.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-[13px] font-medium text-[#1f1a17]">{statusLabel(item.from)} to {statusLabel(item.to).toLowerCase()} · {statusLabel(item.state)}</p>
                  <p className="mt-0.5 text-xs text-[#7a6f6a]">Year {item.graduationYear} · Asked {DATE.format(new Date(item.createdAt))}{item.reviewedAt ? ` · Decided ${DATE.format(new Date(item.reviewedAt))}` : ""}</p>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}

        <Panel title="Support cases">
          {user.activity.cases.length === 0 ? (
            <EmptyState icon="audit" title="No support cases" />
          ) : (
            <ul className="divide-y divide-[#eee9e3]">
              {user.activity.cases.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <p className="text-[13px] font-medium text-[#1f1a17]">{item.title}</p>
                  <p className="mt-0.5 text-xs text-[#7a6f6a]">{statusLabel(item.category)} · {statusLabel(item.status)} · {DATE.format(new Date(item.createdAt))}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Admin history">
          {user.history.length === 0 ? (
            <EmptyState icon="audit" title="No admin actions yet" />
          ) : (
            <ul className="divide-y divide-[#eee9e3]">
              {user.history.map((entry) => (
                <li key={entry.id} className="px-4 py-3">
                  <Badge tone={auditTone(entry.action)}>{AUDIT_ACTION_LABEL[entry.action] ?? entry.action}</Badge>
                  {entry.summary ? <p className="text-[13px] text-[#6d6260]">{entry.summary}</p> : null}
                  <p className="mt-0.5 text-xs text-[#7a6f6a]">{entry.actorName} · {WHEN.format(new Date(entry.createdAt))}</p>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>
      </div>
    </AdminPage>
  );
}
