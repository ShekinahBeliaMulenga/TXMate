import { describe, expect, test } from "bun:test";
import { explainMailFailure } from "../lib/email/mail-failure";

describe("explainMailFailure", () => {
  test("a refused Gmail login points at the App Password", () => {
    expect(explainMailFailure({ code: "EAUTH", responseCode: 535 })).toMatch(/App Password/);
  });
  test("a timeout points at the network and the port", () => {
    expect(explainMailFailure({ code: "ETIMEDOUT" })).toMatch(/465/);
    expect(explainMailFailure({ code: "ECONNECTION" })).toMatch(/could not reach/);
  });
  test("missing settings are listed", () => {
    expect(explainMailFailure({ name: "MailNotConfiguredError", problems: ["SMTP_HOST is not set."] })).toMatch(/SMTP_HOST is not set/);
  });
  test("an unknown error gets a safe generic line, and non-errors do not throw", () => {
    expect(explainMailFailure(new Error("odd"))).toMatch(/could not be sent/);
    expect(explainMailFailure(undefined)).toMatch(/could not be sent/);
    expect(explainMailFailure("text")).toMatch(/could not be sent/);
  });
});
