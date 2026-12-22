function text(value, max, label, optional = false) {
  if (typeof value !== "string" || value.length > max || (!optional && !value.trim())) {
    throw Error(`${label} diperlukan (maksimum ${max} aksara).`);
  }
  return value.trim().normalize("NFC");
}

export function validateId(value, label = "ID") {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw Error(`${label} tidak sah.`);
  }
  return value;
}

export function validateGlossary(input) {
  const word = text(input?.word, 100, "Kata").replace(/\s+/g, " ");
  if (!/[\p{L}\p{N}]/u.test(word)) throw Error("Masukkan kata yang sah.");
  return {
    id: input.id ? validateId(input.id) : null,
    word,
    normalized: word.toLocaleLowerCase("ms-MY"),
    meaning: text(input.meaning, 3000, "Maksud"),
  };
}

export function validateHistory(input) {
  return {
    tid: validateTranslationId(input?.tid),
    title: text(input?.title ?? "", 160, "Tajuk", true),
    body: text(input?.body, 20000, "Tawarikh"),
  };
}

export function validateTranslationId(value) {
  return text(value, 100, "Terjemahan");
}

export const ADMIN_NAME = "Si Pusak Puteh";

export function validateComment(input, admin = false) {
  const name = admin ? ADMIN_NAME : text(input?.name, 60, "Nama tetamu");
  if (/[\r\n\t\u0000-\u001f]/u.test(name)) throw Error("Nama tetamu tidak sah.");
  return {
    name,
    body: text(input?.body, 2000, "Komen"),
    parentId: input?.parentId ? validateId(input.parentId, "Perbincangan") : null,
  };
}

export const PAGE_SIZE = 20;

export function commentPage(value) {
  const page = Number(value ?? 0);
  return Number.isInteger(page) && page >= 0 ? Math.min(page, 10000) : 0;
}
