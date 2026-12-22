const fields = new Set([
  "heroTitle", "heroSubtitle", "missionTitle", "missionText",
  "inspirationTitle", "inspirationText", "hopeTitle", "hopeText",
  "featuresTitle", "contactTitle", "contactText", "footerText",
  ...Array.from({ length: 6 }, (_, i) => [`feature${i + 1}Title`, `feature${i + 1}Text`]).flat(),
]);

export function validateRiwayat(content) {
  if (!content || typeof content !== "object" || Array.isArray(content)) throw Error("Kandungan tidak sah.");
  const entries = Object.entries(content);
  if (!entries.length) throw Error("Tiada perubahan.");
  for (const [key, value] of entries) {
    const max = key.endsWith("Text") || key === "heroSubtitle" ? 5000 : 160;
    if (!fields.has(key) || typeof value !== "string" || value.length > max) throw Error("Kandungan tidak sah.");
  }
  return Object.fromEntries(entries);
}
