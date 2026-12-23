import Link from 'next/link';
import { Art } from '@/components/art/art';
import './auth.css';

/** The shell both sign-in and sign-up sit in: a picture on one side, the form on the other. */
export function AuthPage({ art, title, children }: { art: string; title: string; children: React.ReactNode }) {
  return (
    <div className="ui auth">
      <div className="auth-art"><Art name={art} sizes="(max-width: 56rem) 100vw, 50vw" eager /></div>
      <main>
        <Link href="/" className="wordmark">GrowthLab</Link>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <b>{label}</b>
      <input {...input} aria-describedby={hint ? `${input.id}-hint` : undefined} />
      {hint && <small id={`${input.id}-hint`}>{hint}</small>}
    </label>
  );
}
