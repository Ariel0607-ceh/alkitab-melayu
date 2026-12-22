import { sql, isAdmin } from "./_lib.js";
import { validateRiwayat } from "../lib/riwayat.js";


export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    try {
      const [row] = await sql`select content from riwayat_content where id = 1`;
      return res.json(row?.content || {});
    } catch (error) {
      if (error.code === "42P01") return res.json({});
      return res.status(500).json({ error: "Riwayat tidak dapat dimuatkan." });
    }
  }
  if (req.method !== "POST") return res.status(405).end();
  if (!isAdmin(req)) return res.status(401).json({ error: "Sesi tamat. Log masuk semula." });
  let content;
  try {
    content = validateRiwayat(req.body?.content);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  try {
    await sql`create table if not exists riwayat_content(id int primary key, content jsonb not null default '{}'::jsonb)`;
    const [row] = await sql`insert into riwayat_content(id, content) values(1, ${JSON.stringify(content)}::jsonb)
      on conflict(id) do update set content = riwayat_content.content || excluded.content returning content`;
    return res.json(row.content);
  } catch (error) {
    return res.status(500).json({ error: "Riwayat tidak dapat disimpan." });
  }
}
