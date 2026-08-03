/** Erro de domínio com status HTTP, para os Route Handlers traduzirem direto. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound = (message: string) => new AppError(404, message)
export const badRequest = (message: string) => new AppError(400, message)
export const conflict = (message: string) => new AppError(409, message)
