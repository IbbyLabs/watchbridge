import type { ReactNode } from 'react';
import { Logo } from '../components/Logo.tsx';
import { Footer } from '../components/Footer.tsx';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="auth wrap">
      <div className="auth-center">
        <div className="auth-column">
          <div className="brand auth-brand">
            <Logo className="app-logo" />
            Watchbridge
          </div>
          <div className="card auth-card">
            <h1>{title}</h1>
            <p className="auth-sub">{subtitle}</p>
            <div className="auth-body">{children}</div>
          </div>
        </div>
      </div>
      <div className="auth-column">
        <Footer />
      </div>
    </main>
  );
}
