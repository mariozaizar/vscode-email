import { decodeEncodedWords } from './emailTransforms.js';

/**
 * Experimental 2-pass identity-based anonymizer for email documents,
 * aligned with `email.sublime-syntax`.
 *
 * Consistently replaces unique email addresses and associated display names
 * (including RFC 2047 encoded-word names and standalone body mentions) while
 * preserving CRLF/LF line endings, ID/MIME headers, MIME boundaries, Base64
 * payloads, and system role addresses (`noreply`, `postmaster`, etc.).
 */

export interface AnonymizeResult {
  text: string;
  stats: {
    addresses: number;
    names: number;
  };
}

const ANON_IDENTITIES: ReadonlyArray<readonly [string, string]> = [
  ['Jon Snow', 'jon.snow@example.com'],
  ['Arya Stark', 'arya.stark@example.org'],
  ['Tyrion Lannister', 'tyrion.lannister@example.net'],
  ['Daenerys Targaryen', 'daenerys.targaryen@example.com'],
  ['Sansa Stark', 'sansa.stark@example.org'],
  ['Jaime Lannister', 'jaime.lannister@example.net'],
  ['Cersei Lannister', 'cersei.lannister@example.com'],
  ['Eddard Stark', 'eddard.stark@example.org'],
  ['Bran Stark', 'bran.stark@example.net'],
  ['Robb Stark', 'robb.stark@example.com'],
  ['Catelyn Stark', 'catelyn.stark@example.org'],
  ['Tywin Lannister', 'tywin.lannister@example.net'],
  ['Sandor Clegane', 'sandor.clegane@example.com'],
  ['Brienne Tarth', 'brienne.tarth@example.org'],
  ['Jorah Mormont', 'jorah.mormont@example.net'],
  ['Samwell Tarly', 'samwell.tarly@example.com'],
  ['Davos Seaworth', 'davos.seaworth@example.org'],
  ['Petyr Baelish', 'petyr.baelish@example.net'],
  ['Theon Greyjoy', 'theon.greyjoy@example.com'],
  ['Yara Greyjoy', 'yara.greyjoy@example.org'],
  ['Stannis Baratheon', 'stannis.baratheon@example.net'],
  ['Robert Baratheon', 'robert.baratheon@example.com'],
  ['Margaery Tyrell', 'margaery.tyrell@example.org'],
  ['Olenna Tyrell', 'olenna.tyrell@example.net'],
  ['Oberyn Martell', 'oberyn.martell@example.com'],
];

const ANON_DOMAINS = ['example.com', 'example.org', 'example.net'] as const;

const ANON_SYSTEM_ROLES = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'bounces',
  'bounce',
  'notifications',
  'alerts',
  'daemon',
] as const;

const SKIP_HEADERS_RE =
  /^(?:Message-ID|In-Reply-To|References|Content-ID|Resent-Message-ID|Content-Type|Content-Disposition|Content-Transfer-Encoding):/i;
const NO_DISPLAY_NAME_HEADERS_RE =
  /^(?:Received|DKIM-Signature|DomainKey-Signature|Message-Signature|ARC-[A-Za-z0-9-]+|Authentication-Results|Received-SPF):/i;
const MBOX_ENVELOPE_RE =
  /^From[ \t]+\S+[ \t]+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[ \t]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[ \t]+/;
const FORWARDED_ADDR_HEADER_RE = /^[ \t>]*?(?:From|To|Cc|Bcc|Reply-To|Sender):/i;
const CTE_BASE64_RE = /^Content-Transfer-Encoding:[ \t]*base64\b/i;

const EMAIL_PATTERN = '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}';
const QUOTED_ADDR_RE = new RegExp(`"([^"\\r\\n]+)"([ \\t]*)<(${EMAIL_PATTERN})>`, 'g');
const ENCODED_ADDR_RE = new RegExp(
  `((?:^|(?<=[:,]))[ \\t]*)((?:=\\?[^?\\s]+\\?[bBqQ]\\?[^?\\s]+\\?=[ \\t]*)+)<(${EMAIL_PATTERN})>`,
  'g'
);
const UNQUOTED_ADDR_RE = new RegExp(
  `((?:^|(?<=[:,]))[ \\t]*)([^\\s"<>,;:=()?@](?:[^"<>,;:=()@\\r\\n]{0,120}[^\\s"<>,;:=()?@])?)([ \\t]*)<(${EMAIL_PATTERN})>`,
  'g'
);
const BARE_EMAIL_RE = new RegExp(
  `(?<![a-zA-Z0-9._%+-])(${EMAIL_PATTERN})(?![a-zA-Z0-9-])(?!(?:\\.[a-zA-Z0-9]))`,
  'g'
);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCaseRole(role: string): string {
  return role
    .split('-')
    .map((part) => (part ? `${part[0].toUpperCase()}${part.slice(1)}` : part))
    .join(' ');
}

export class AnonymizerState {
  readonly addrMap = new Map<string, readonly [string, string]>();
  readonly nameMap = new Map<string, string>();
  readonly generatedEmails = new Set<string>();
  private readonly roleCounts = new Map<string, number>();
  private readonly identities: Array<readonly [string, string]>;
  private identityIdx = 0;
  private fallbackCounter = 0;

  constructor(rng: () => number = Math.random) {
    this.identities = [...ANON_IDENTITIES];
    for (let i = this.identities.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [this.identities[i], this.identities[j]] = [this.identities[j], this.identities[i]];
    }
  }

  private nextPerson(): readonly [string, string] {
    if (this.identityIdx < this.identities.length) {
      const id = this.identities[this.identityIdx];
      this.identityIdx += 1;
      return id;
    }
    this.fallbackCounter += 1;
    const n = this.fallbackCounter;
    const domain = ANON_DOMAINS[(n - 1) % ANON_DOMAINS.length];
    return [`User ${n}`, `user${n}@${domain}`];
  }

  getIdentity(realEmail: string): readonly [string, string] {
    const key = realEmail.toLowerCase();
    const existing = this.addrMap.get(key);
    if (existing) {
      return existing;
    }

    const localPart = key.split('@', 1)[0] ?? '';
    const matchedRole = ANON_SYSTEM_ROLES.find(
      (role) =>
        localPart === role ||
        localPart.startsWith(`${role}+`) ||
        localPart.startsWith(`${role}-`)
    );

    let identity: readonly [string, string];
    if (matchedRole) {
      const count = this.roleCounts.get(matchedRole) ?? 0;
      this.roleCounts.set(matchedRole, count + 1);
      const domain = ANON_DOMAINS[count % ANON_DOMAINS.length];
      const suffix = count === 0 ? '' : `-${count + 1}`;
      const fakeEmail = `${matchedRole}${suffix}@${domain}`;
      const fakeName = titleCaseRole(matchedRole);
      identity = [fakeName, fakeEmail];
    } else {
      identity = this.nextPerson();
    }

    this.addrMap.set(key, identity);
    this.generatedEmails.add(identity[1].toLowerCase());
    return identity;
  }

  recordName(rawName: string, fakeName: string): void {
    const cleaned = rawName.trim();
    if (cleaned.length >= 3 && !cleaned.includes('=?')) {
      this.nameMap.set(cleaned, fakeName);
    }
    if (cleaned.includes('=?')) {
      const decoded = decodeEncodedWords(cleaned).trim();
      if (decoded.length >= 3) {
        this.nameMap.set(decoded, fakeName);
      }
    }
  }
}

function splitLinesKeepEnds(text: string): string[] {
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\n') {
      lines.push(text.slice(start, i + 1));
      start = i + 1;
    }
  }
  if (start < text.length) {
    lines.push(text.slice(start));
  }
  return lines;
}

/**
 * Consistently anonymize email addresses and associated display names across
 * headers and body mentions while preserving line endings, ID/MIME headers,
 * MIME boundaries, and Base64 payload blocks.
 */
export function anonymizeEmailDocument(
  text: string,
  options?: { state?: AnonymizerState; rng?: () => number }
): AnonymizeResult {
  const state = options?.state ?? new AnonymizerState(options?.rng);
  const lines = splitLinesKeepEnds(text);
  const processed: string[] = [];
  const lineFlags: Array<{ skipAll: boolean; skipNames: boolean }> = [];

  let inHeaders = true;
  let currentHeaderIsId = false;
  let currentHeaderNoName = false;
  let pendingBase64 = false;
  let inBase64Body = false;

  for (const line of lines) {
    const stripped = line.trim();

    // MIME boundary resets part header state and exits Base64 body
    if (stripped.startsWith('--') && stripped.length > 2 && !stripped.includes(' ')) {
      inHeaders = true;
      currentHeaderIsId = false;
      currentHeaderNoName = false;
      pendingBase64 = false;
      inBase64Body = false;
      processed.push(line);
      lineFlags.push({ skipAll: true, skipNames: true });
      continue;
    }

    // MBOX envelope line resets message header state
    if (MBOX_ENVELOPE_RE.test(line)) {
      inHeaders = true;
      currentHeaderIsId = false;
      currentHeaderNoName = true;
      pendingBase64 = false;
      inBase64Body = false;
      const newLine = line.replace(BARE_EMAIL_RE, (addr) => state.getIdentity(addr)[1]);
      processed.push(newLine);
      lineFlags.push({ skipAll: false, skipNames: true });
      continue;
    }

    if (inHeaders) {
      if (!stripped) {
        inHeaders = false;
        currentHeaderIsId = false;
        currentHeaderNoName = false;
        if (pendingBase64) {
          inBase64Body = true;
          pendingBase64 = false;
        }
        processed.push(line);
        lineFlags.push({ skipAll: true, skipNames: true });
        continue;
      }

      if (!/^[ \t]/.test(line)) {
        currentHeaderIsId = SKIP_HEADERS_RE.test(line);
        currentHeaderNoName = NO_DISPLAY_NAME_HEADERS_RE.test(line);
        if (CTE_BASE64_RE.test(line)) {
          pendingBase64 = true;
        }
      }

      if (currentHeaderIsId) {
        processed.push(line);
        lineFlags.push({ skipAll: true, skipNames: true });
        continue;
      }
    } else if (inBase64Body) {
      processed.push(line);
      lineFlags.push({ skipAll: true, skipNames: true });
      continue;
    }

    const allowDisplayNames = !currentHeaderNoName;
    let newLine = line;

    if (allowDisplayNames) {
      newLine = newLine.replace(
        QUOTED_ADDR_RE,
        (full, origName: string, ws: string, addr: string) => {
          if (state.generatedEmails.has(addr.toLowerCase())) {
            return full;
          }
          const [fakeName, fakeEmail] = state.getIdentity(addr);
          state.recordName(origName, fakeName);
          return `"${fakeName}"${ws}<${fakeEmail}>`;
        }
      );

      if (inHeaders || FORWARDED_ADDR_HEADER_RE.test(newLine)) {
        newLine = newLine.replace(
          ENCODED_ADDR_RE,
          (full, prefix: string, origName: string, addr: string) => {
            if (state.generatedEmails.has(addr.toLowerCase())) {
              return full;
            }
            const [fakeName, fakeEmail] = state.getIdentity(addr);
            state.recordName(origName, fakeName);
            return `${prefix}${fakeName} <${fakeEmail}>`;
          }
        );

        newLine = newLine.replace(
          UNQUOTED_ADDR_RE,
          (full, prefix: string, origName: string, ws: string, addr: string) => {
            if (state.generatedEmails.has(addr.toLowerCase())) {
              return full;
            }
            const [fakeName, fakeEmail] = state.getIdentity(addr);
            state.recordName(origName, fakeName);
            return `${prefix}${fakeName}${ws}<${fakeEmail}>`;
          }
        );
      }
    }

    newLine = newLine.replace(BARE_EMAIL_RE, (addr) => {
      if (state.generatedEmails.has(addr.toLowerCase())) {
        return addr;
      }
      return state.getIdentity(addr)[1];
    });

    processed.push(newLine);
    lineFlags.push({ skipAll: false, skipNames: currentHeaderNoName });
  }

  // Pass 2: Replace standalone mentions of captured display names (longest first)
  if (state.nameMap.size > 0) {
    const sortedNames = [...state.nameMap.keys()].sort((a, b) => b.length - a.length);
    const namePattern = new RegExp(
      `(?<!\\w)(${sortedNames.map(escapeRegex).join('|')})(?!\\w)`,
      'gi'
    );
    const lookupLower = new Map<string, string>();
    for (const [k, v] of state.nameMap.entries()) {
      lookupLower.set(k.toLowerCase(), v);
    }

    for (let idx = 0; idx < processed.length; idx += 1) {
      const flags = lineFlags[idx];
      if (flags.skipAll || flags.skipNames) {
        continue;
      }
      processed[idx] = processed[idx].replace(
        namePattern,
        (match) => lookupLower.get(match.toLowerCase()) ?? match
      );
    }
  }

  return {
    text: processed.join(''),
    stats: {
      addresses: state.addrMap.size,
      names: state.nameMap.size,
    },
  };
}
