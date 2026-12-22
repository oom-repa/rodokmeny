import { db } from "@/lib/db";
import { issueBody, issueTitle, type FeedbackRecord } from "@/lib/feedback-format";
import { feedback } from "@/lib/schema";
import { GITHUB_TIMEOUT_MS } from "@/lib/feedback-limit";

const DEFAULT_REPO = "oom-repa/zpetna-vazba";
const LABEL = "rodokmeny";

/** Založí issue v soukromém repu se zpětnou vazbou; bez tokenu nic nedělá. Vrací URL issue. */
async function createIssue(f: FeedbackRecord) {
  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token) return null;
  const repo = process.env.FEEDBACK_GITHUB_REPO || DEFAULT_REPO;
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "rodokmeny-feedback",
    },
    body: JSON.stringify({ title: issueTitle(f), body: issueBody(f), labels: [LABEL] }),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { html_url: string }).html_url;
}

/** Uloží zpětnou vazbu do DB a pošle ji jako issue. Stačí, když projde aspoň jedno z toho. */
export async function saveFeedback(f: FeedbackRecord, userId?: string) {
  let issueUrl: string | null = null;
  let issueError: unknown;
  try {
    issueUrl = await createIssue(f);
  } catch (e) {
    issueError = e;
    console.error("feedback: issue se nepodařilo založit", e);
  }
  try {
    await db()
      .insert(feedback)
      .values({
        kind: f.kind,
        message: f.message,
        who: f.who,
        ref: f.ref,
        rating: f.rating,
        question: f.question,
        attachment: f.attachment,
        userId,
        account: f.account,
        role: f.role,
        version: f.version,
        context: f.context,
        issueUrl,
      });
  } catch (e) {
    console.error("feedback: uložení do DB selhalo", e);
    if (!issueUrl) throw issueError ?? e;
  }
  return issueUrl;
}
