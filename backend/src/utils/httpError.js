export class HttpError extends Error {
  constructor(status, code, message) {
    super(message || code);
    this.status = status;
    this.code = code;
  }
}

// Messages raised by SQL functions (RAISE EXCEPTION '<code>') -> HTTP mapping.
const DB_ERRORS = {
  forbidden: [403, 'You are not allowed to do that.'],
  not_found: [404, 'Not found.'],
  slug_taken: [409, 'That workspace URL is already taken.'],
  invalid_slug: [400, 'Workspace URL must be 3-40 characters: lowercase letters, numbers and hyphens.'],
  invalid_name: [400, 'Name must be between 1 and 80 characters.'],
  invalid_email: [400, 'Enter a valid e-mail address.'],
  invalid_role: [400, 'Invalid role.'],
  already_member: [409, 'That person is already a member of this workspace.'],
  invitation_exists: [409, 'A pending invitation already exists for that e-mail.'],
  invitation_expired: [410, 'This invitation has expired.'],
  invitation_not_pending: [409, 'This invitation is no longer pending.'],
  plan_member_limit_reached: [409, 'The workspace plan member limit has been reached. Upgrade the plan to add more people.'],
  workspace_not_active: [409, 'This workspace is not active.'],
};

/** Convert a PostgREST/PostgreSQL error into an HttpError without leaking internals. */
export function fromDb(error) {
  const known = DB_ERRORS[error?.message];
  if (known) return new HttpError(known[0], error.message, known[1]);
  if (error?.code === '42501' || error?.code === 'PGRST301') return new HttpError(403, 'forbidden', DB_ERRORS.forbidden[1]);
  return new HttpError(500, 'database_error', 'Something went wrong. Please try again.');
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
