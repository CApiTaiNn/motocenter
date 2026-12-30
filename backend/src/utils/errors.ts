export class HttpError extends Error {
  status: number
  // Stable machine code so clients can react without matching the message.
  code?: string

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.name = 'HttpError'
    this.status = status
    this.code = code
  }
}
