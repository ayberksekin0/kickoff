import { z } from "zod";
import { badRequest } from "../errors.js";

/** Gövdeyi şemaya göre doğrular; şemada olmayan alanlar atılır. */
export function parseBody(schema, req) {
  const result = schema.safeParse(req.body ?? {});
  if (result.success) return result.data;

  const fields = {};
  for (const issue of result.error.issues) fields[issue.path[0] ?? "_"] ??= issue.message;
  throw badRequest(Object.values(fields)[0], fields);
}

const uuid = z.uuid();

/** Geçersiz id veritabanına hiç gitmesin. */
export function checkId(req, res, next, value) {
  if (!uuid.safeParse(value).success) throw badRequest("Geçersiz adres.");
  next();
}
