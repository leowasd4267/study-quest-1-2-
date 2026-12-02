import { getDatabase } from "@netlify/database";
import type { Config } from "@netlify/functions";

const db = getDatabase();
const allowedSubjects = new Set(["science", "social"]);

export default async (request: Request) => {
  if (request.method === "GET") {
    const url = new URL(request.url);
    const subject = url.searchParams.get("subject");
    const level = Number(url.searchParams.get("level"));
    if (!subject || !allowedSubjects.has(subject) || !Number.isInteger(level) || level < 1 || level > 3)
      return Response.json({ error: "올바른 과목과 레벨을 입력해 주세요." }, { status: 400 });
    const rows = await db.sql<{ nickname: string; score: number; seconds: number }>`
      SELECT nickname, score, seconds FROM leaderboard_entries
      WHERE subject = ${subject} AND level = ${level}
      ORDER BY score DESC, seconds ASC, created_at ASC LIMIT 10`;
    return Response.json(rows);
  }
  if (request.method === "POST") {
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
    const subject = typeof body?.subject === "string" ? body.subject : "";
    const level = Number(body?.level), score = Number(body?.score), seconds = Number(body?.seconds ?? 0);
    if (!/^[가-힣a-zA-Z0-9 _-]{1,15}$/.test(nickname) || !allowedSubjects.has(subject) || !Number.isInteger(level) || level < 1 || level > 3 || !Number.isInteger(score) || score < 0 || score > 20 || !Number.isInteger(seconds) || seconds < 0)
      return Response.json({ error: "입력값을 다시 확인해 주세요." }, { status: 400 });
    await db.sql`INSERT INTO leaderboard_entries (nickname, subject, level, score, seconds) VALUES (${nickname}, ${subject}, ${level}, ${score}, ${seconds})`;
    return Response.json({ ok: true }, { status: 201 });
  }
  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = { path: "/api/leaderboard", method: ["GET", "POST"] };
