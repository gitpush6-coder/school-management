import { useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, UserPlus, X } from 'lucide-react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_CHARS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';

function generateSecurePassword(length = 12) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += PASSWORD_CHARS[bytes[i] % PASSWORD_CHARS.length];
  }
  return result;
}

export default function CreateTeacherForm({ onSubmit, onCancel }) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  function handleGeneratePassword() {
    const generated = generateSecurePassword(12);
    setPassword(generated);
    setConfirmPassword(generated);
    setShowPassword(true);
    setFormError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const cleanName = displayName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setFormError('Teacher full name is required.');
      return;
    }

    if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setFormError('Temporary password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Password confirmation does not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        displayName: cleanName,
        email: cleanEmail,
        password,
      });
      setDisplayName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    } catch (err) {
      setFormError(err?.message || 'Unable to create teacher account.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-[#E5E0D5] p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#252525]">
            Create Teacher Account
          </h2>
          <p className="mt-0.5 text-xs text-[#647067]">
            Create a Firebase Authentication account with a temporary password for a teacher.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="p-1.5 rounded-lg text-[#647067] hover:text-[#252525] hover:bg-[#F2EFE9]"
          aria-label="Close form"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="teacher-name"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="teacher-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Enter teacher full name"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
          </div>

          <div>
            <label
              htmlFor="teacher-email"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="teacher-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@example.com"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="teacher-password"
                className="block text-sm font-medium text-[#252525]"
              >
                Temporary Password <span className="text-red-600">*</span>
              </label>
              <button
                type="button"
                onClick={handleGeneratePassword}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1B4332] hover:text-[#1B4332] disabled:opacity-50"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                Generate Password
              </button>
            </div>
            <div className="relative">
              <input
                id="teacher-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                disabled={isSubmitting}
                className="w-full rounded-lg border border-[#E5E0D5] pl-3 pr-10 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 px-3 flex items-center text-[#647067] hover:text-[#252525]"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="teacher-confirm-password"
              className="block text-sm font-medium text-[#252525] mb-1.5"
            >
              Confirm Password <span className="text-red-600">*</span>
            </label>
            <input
              id="teacher-confirm-password"
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter temporary password"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[#E5E0D5] px-3 py-2 text-sm text-[#252525] placeholder:text-[#647067]/70 focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/20 disabled:bg-[#F2EFE9]"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-medium text-[#252525] hover:bg-[#F2EFE9] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2 text-sm font-medium text-white hover:bg-[#143326] disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>Create Teacher</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
