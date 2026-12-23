import { createHmac, randomUUID } from "node:crypto";
import { sql, isAdmin } from "./_lib.js";
import { validateId, validateGlossary, validateHistory, validateTranslationId, validateComment, commentPage, PAGE_SIZE, ADMIN_NAME } from "../lib/ruangan.js";
import { ruanganSchema } from "../lib/ruangan-schema.js";

const sections = new Set(["glossary", "history", "wacana"]);
const operations = {
  saveGlossary: "glossary", deleteGlossary: "glossary",
  saveHistory: "history", deleteHistory: "history",
  addComment: "wacana", deleteComment: "wacana",
};

async function withTable(section, action) {
  try { return await action(); }
  catch (error) {
    if (error.code !== "42P01" && !(section === "wacana" && error.code === "42703")) throw error;
    try { await sql.transaction(ruanganSchema(sql, section)); }
    catch (createError) {
      // Another request may have created the same table at the same time.
      if (!["42P07", "23505"].includes(createError.code)) throw createError;
    }
    return action();
  }
}

async function readSection(section, page) {
  if (section === "glossary") return sql`select id, word, meaning from khazanah_kata order by normalized`;
  if (section === "history") return sql`select tid, title, body from tawarikh order by tid`;
  const roots = await sql`select id, parent_id, case when is_admin then ${ADMIN_NAME} else guest_name end as guest_name, body, is_admin, created_at from wacana_posts where parent_id is null order by created_at desc, id desc limit ${PAGE_SIZE + 1} offset ${commentPage(page) * PAGE_SIZE}`;
  const threads = roots.slice(0, PAGE_SIZE);
  if (!threads.length) return { posts: [], hasMore: false };
  const replies = await sql`with recursive descendants as (
    select id, parent_id, guest_name, body, is_admin, created_at from wacana_posts where parent_id = any(${threads.map(row => row.id)}::text[])
    union all
    select p.id, p.parent_id, p.guest_name, p.body, p.is_admin, p.created_at from wacana_posts p join descendants d on p.parent_id = d.id
  ) select id, parent_id, case when is_admin then ${ADMIN_NAME} else guest_name end as guest_name, body, is_admin, created_at from descendants order by created_at, id`;
  return { posts: [...threads, ...replies], hasMore: roots.length > PAGE_SIZE };
}

function visitorHash(req) {
  const address = String(req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "alkitab-wacana";
  return createHmac("sha256", secret).update(address).digest("hex");
}

async function writeSection(op, body, req) {
  if (op === "saveGlossary") {
    const { id, word, normalized, meaning } = validateGlossary(body);
    if (id) {
      const rows = await sql`update khazanah_kata set word=${word}, normalized=${normalized}, meaning=${meaning} where id=${id} returning id`;
      if (!rows.length) throw Error("Kata tidak ditemui.");
    } else {
      await sql`insert into khazanah_kata(id, word, normalized, meaning) values(${randomUUID()}, ${word}, ${normalized}, ${meaning})`;
    }
  } else if (op === "deleteGlossary") {
    await sql`delete from khazanah_kata where id=${validateId(body.id)}`;
  } else if (op === "saveHistory") {
    const { tid, title, body: history } = validateHistory(body);
    await sql`insert into tawarikh(tid,title,body) values(${tid},${title},${history}) on conflict(tid) do update set title=excluded.title, body=excluded.body`;
  } else if (op === "deleteHistory") {
    await sql`delete from tawarikh where tid=${validateTranslationId(body.tid)}`;
  } else if (op === "addComment") {
    const adminAuthor = isAdmin(req);
    const { name, body: comment, parentId } = validateComment(body, adminAuthor);
    if (parentId) {
      const parent = await sql`select id from wacana_posts where id=${parentId}`;
      if (!parent.length) throw Error("Perbincangan ini tidak lagi tersedia.");
    }
    const visitor = visitorHash(req);
    const [, rows] = await sql.transaction([
      sql`select pg_advisory_xact_lock(hashtextextended(${visitor}, 0))`,
      sql`insert into wacana_posts(id,parent_id,guest_name,body,visitor_hash,is_admin)
        select ${randomUUID()}, ${parentId}, ${name}, ${comment}, ${visitor}, ${adminAuthor}
        where not exists (select 1 from wacana_posts where visitor_hash=${visitor} and created_at > now() - interval '8 seconds')
        and (select count(*) from wacana_posts where visitor_hash=${visitor} and created_at > now() - interval '5 minutes') < 10
        returning id, parent_id, guest_name, body, is_admin, created_at`,
    ]);
    if (!rows.length) {
      const error = Error("Tunggu sebentar sebelum menghantar komen lagi.");
      error.status = 429;
      throw error;
    }
    return { ok: true, post: rows[0] };
  } else {
    await sql`delete from wacana_posts where id=${validateId(body.id)}`;
  }
  return { ok: true };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const section = String(req.query.section || "");
    if (!sections.has(section)) return res.status(400).json({ error: "Ruangan tidak sah." });
    try {
      const read = () => readSection(section, req.query.page);
      return res.json(await (section === "wacana" ? withTable(section, read) : read()));
    }
    catch (error) {
      if (error.code === "42P01") return res.json(section === "wacana" ? { posts: [], hasMore: false } : []);
      return res.status(500).json({ error: "Ruangan tidak dapat dimuatkan." });
    }
  }
  if (req.method !== "POST") return res.status(405).end();
  const body = req.body || {};
  if (!Object.hasOwn(operations, body.op)) return res.status(400).json({ error: "Operasi tidak sah." });
  if (body.op !== "addComment" && !isAdmin(req)) return res.status(401).json({ error: "Sesi tamat. Log masuk semula." });
  try {
    return res.json(await withTable(operations[body.op], () => writeSection(body.op, body, req)));
  } catch (error) {
    const message = error.code === "23505" ? "Kata ini sudah wujud." : error.code === "23503" ? "Rekod tidak lagi tersedia." : error.code ? "Perubahan tidak dapat disimpan." : error.message;
    return res.status(error.status || 400).json({ error: message });
  }
}
