import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { IconClose, IconMenu } from './icons.tsx';
import { Logo } from './Logo.tsx';
import { Footer } from './Footer.tsx';
import { useSession } from '../lib/session.tsx';

const LINKS = [
  { to: '/syncs', label: 'Syncs' },
  { to: '/connections', label: 'Connections' },
  { to: '/settings', label: 'Settings' },
];

function ScrollEdge() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const onScroll = () => setOn(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return <div className={`edge${on ? ' on' : ''}`} aria-hidden="true" />;
}

/** The kit phone menu: closes on a link, an outside click, Escape, or widening past the phone break. */
function usePhoneMenu() {
  const [open, setOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();

  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Node) || !shellRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const wide = window.matchMedia('(min-width: 761px)');
    const onWide = (m: MediaQueryListEvent) => {
      if (m.matches) setOpen(false);
    };
    document.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
    };
  }, [open]);

  return { open, setOpen, shellRef, buttonRef };
}

export function Layout({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const menu = usePhoneMenu();
  const name = user?.username ?? user?.email ?? null;

  return (
    <div className="app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <ScrollEdge />
      <div className="nav-shell wrap" ref={menu.shellRef}>
        <nav className="bar glass" aria-label="Primary">
          <Link className="brand" to="/syncs">
            <Logo className="app-logo" />
            Watchbridge
          </Link>
          <ul className="nav-links">
            {LINKS.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to}>{label}</NavLink>
              </li>
            ))}
          </ul>
          {name && (
            <span className="nav-user hide-sm" title={`Signed in as ${name}`}>
              <span className="sr">Signed in as </span>
              {name}
            </span>
          )}
          <button
            ref={menu.buttonRef}
            className="icon-btn tint nav-menu-btn"
            type="button"
            aria-expanded={menu.open}
            aria-controls="nav-menu"
            aria-label={menu.open ? 'Close menu' : 'Menu'}
            onClick={() => menu.setOpen((v) => !v)}
          >
            <IconMenu className="i-open" />
            <IconClose className="i-shut" />
          </button>
        </nav>
        <div className="nav-menu" id="nav-menu" hidden={!menu.open}>
          <ul>
            {LINKS.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} onClick={() => menu.setOpen(false)}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
          {name && (
            <p className="nav-menu-user">
              Signed in as <b>{name}</b>
            </p>
          )}
        </div>
      </div>

      <main id="main" tabIndex={-1} className="wrap app-main">
        <div className="app-page">{children}</div>
        <Footer />
      </main>
    </div>
  );
}
