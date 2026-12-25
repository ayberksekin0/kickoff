/** İstemciye gösterilmesi güvenli olan, beklenen hatalar. */
export class AppError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export const badRequest = (message, fields) => new AppError(400, message, fields);
export const forbidden = (message = "Bu kadroyu yalnızca kuran kişi değiştirebilir.") => new AppError(403, message);
export const notFound = (message = "Aradığın şey bulunamadı.") => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);
