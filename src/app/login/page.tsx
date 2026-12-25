import { loginConfigured, safePath } from '@/lib/session';
import styles from './login.module.css';

const ERRORS: Record<string, string> = {
  wrong: 'Wrong password.',
  busy: 'Too many attempts at once. Try again in a moment.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  const message = typeof error === 'string' ? ERRORS[error] : undefined;

  return (
    <div className={styles.container}>
      <form className={styles.card} action="/api/login" method="post">
        <h1 className={styles.title}>Fluxion</h1>
        {loginConfigured() ? (
          <>
            <input type="hidden" name="next" value={safePath(next)} />
            {/* Lets password managers save the entry */}
            <input type="text" name="username" value="operator" autoComplete="username" readOnly hidden />
            <label className={styles.label} htmlFor="password">Password</label>
            <input className={styles.input} id="password" name="password" type="password" autoComplete="current-password" required autoFocus />
            {message && <p className={styles.error} role="alert">{message}</p>}
            <button className={styles.button} type="submit">Sign in</button>
          </>
        ) : (
          <p className={styles.label}>
            No operator password is set. Run scripts/set-operator-password.mjs, add the line it prints to the .env file, and redeploy.
          </p>
        )}
      </form>
    </div>
  );
}
