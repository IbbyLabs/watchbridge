import { useEffect, useState } from 'react';
import { IBBYLABS } from '../lib/brand.ts';
import { fetchVersion } from '../lib/version.ts';
import { IconDiscord, IconDm, IconKofi } from './icons.tsx';

export function Footer() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchVersion().then((info) => {
      if (active) setVersion(info?.version ?? null);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <footer>
      <a className="credit" href={IBBYLABS.siteUrl} target="_blank" rel="noreferrer" title="IbbyLabs website">
        <img src="/ibbylabs-mark-60.png" alt="" width="18" height="20" />
        {IBBYLABS.developerCredit}
      </a>
      <ul className="foot-links" aria-label="Contact and support">
        <li>
          <a href={IBBYLABS.discordServerUrl} target="_blank" rel="noreferrer" title="Join the Discord community">
            <IconDiscord />
            Discord
          </a>
        </li>
        <li>
          <a
            href={IBBYLABS.discordDmUrl}
            target="_blank"
            rel="noreferrer"
            title={`Message ${IBBYLABS.discordDmHandle} on Discord`}
          >
            <IconDm />
            DM
          </a>
        </li>
        <li>
          <a href={IBBYLABS.kofiUrl} target="_blank" rel="noreferrer" title="Support on Ko-fi">
            <IconKofi />
            Ko-fi
          </a>
        </li>
      </ul>
      <ul className="foot-nav" aria-label="Watchbridge">
        <li>
          <a href={IBBYLABS.sourceUrl} target="_blank" rel="noreferrer" title="Watchbridge source on GitHub">
            Source
          </a>
        </li>
        <li>
          <a href={IBBYLABS.privacyUrl} target="_blank" rel="noreferrer" title="Watchbridge privacy notice">
            Privacy
          </a>
        </li>
        {version && (
          <li>
            <span className="foot-version" title="Watchbridge version">
              v{version}
            </span>
          </li>
        )}
      </ul>
    </footer>
  );
}
