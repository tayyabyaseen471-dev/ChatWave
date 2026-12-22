// Maps database / auth errors to readable text (SRS 3.1: understandable errors).
const DB = {
  forbidden: 'You are not allowed to do that.',
  not_found: 'That item no longer exists.',
  slug_taken: 'That workspace URL is already taken.',
  invalid_slug: 'Workspace URL must be 3–40 characters: lowercase letters, numbers and hyphens.',
  invalid_name: 'Name must be between 1 and 80 characters.',
  invalid_email: 'Enter a valid e-mail address.',
  already_member: 'That person is already a member.',
  invitation_exists: 'A pending invitation already exists for that e-mail.',
  invitation_expired: 'This invitation has expired.',
  invitation_not_pending: 'This invitation is no longer pending.',
  plan_member_limit_reached: 'Your plan’s member limit has been reached. Upgrade the plan to add more people.',
  workspace_not_active: 'This workspace is not active, so this action is unavailable.',
  edit_window_closed: 'Messages can only be edited within 15 minutes of sending.',
  delete_window_closed: 'Messages can only be deleted for everyone within 48 hours of sending.',
  message_deleted: 'That message was deleted.',
  owner_cannot_leave: 'Owners cannot leave their workspace. Close it or contact support.',
  default_group_locked: 'You cannot leave the workspace’s default group.',
  invalid_participant: 'One of the selected people is not an active member of this workspace.',
};

export function friendly(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  const msg = error.message || '';
  if (DB[msg]) return DB[msg];
  if (error.code === 'network_error' || /failed to fetch|networkerror|network request failed/i.test(msg)) return 'Network problem. Check your connection and try again.';
  if (/invalid login credentials/i.test(msg)) return 'Incorrect e-mail or password.';
  if (/email not confirmed/i.test(msg)) return 'Please verify your e-mail first. Check your inbox for the confirmation link.';
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts. Please wait a moment and try again.';
  if (/password should be|weak/i.test(msg)) return 'Choose a stronger password (at least 8 characters).';
  if (/provider is not enabled|unsupported provider/i.test(msg)) return 'This sign-in method is not enabled for this project yet.';
  if (error.status && error.status < 500 && error.message) return error.message; // backend messages are already safe
  return fallback;
}
