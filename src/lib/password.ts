/** bcrypt reads only the first 72 bytes, so a longer password would be cut without telling anyone. */
export const PASSWORD_MAX_BYTES = 72;

// The passwords tried first in every attack (8 characters or more).
const COMMON = new Set([
  '12345678', '123456789', '1234567890', '123123123', '12341234', '87654321', '11111111', '00000000', '88888888', '147258369', '1q2w3e4r', '1qaz2wsx',
  'qwertyui', 'qwertyuiop', 'qwerty12', 'qwerty123', 'asdfghjkl', 'zxcvbnm1', 'abcd1234', 'abc12345', 'a1b2c3d4', 'aa123456', 'password', 'password1',
  'password12', 'password123', 'password@123', 'passw0rd', 'p@ssw0rd', 'pass@123', 'pass1234', 'iloveyou', 'sunshine', 'princess', 'football', 'baseball',
  'superman', 'welcome1', 'welcome123', 'welcome@123', 'admin123', 'admin@123', 'admin1234', 'letmein1', 'india123', 'india@123', 'test1234', 'test@123',
  'changeme', 'trustno1', 'whatever', 'computer', 'internet', 'krishna1', 'krishna123', 'growthlab', 'growthlab123',
]);

/** Why a password cannot be used, or null when it is fine. */
export function passwordProblem(password: string, email = ''): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.';
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'Password is too long. Use up to 72 characters.';
  const p = password.toLowerCase();
  const e = email.toLowerCase();
  if (COMMON.has(p) || new Set(p).size < 3 || (e && (p === e || p === e.split('@')[0]))) return 'That password is easy to guess. Please choose another.';
  return null;
}
