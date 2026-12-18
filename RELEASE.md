# StageReady 1.0.1

- Make the required age and policy acknowledgement visibly checkable on desktop
  and mobile, with a clickable label and a clear instruction.
- Keep shared text-field sizing and padding off native checkboxes.
- Consent, Turnstile, recovery, and server-side account protections are unchanged.

# StageReady 1.0.0

The first stable release prepares the public web workspace for U.S. adult
musicians: repertoire, setlists, practice tracking, performance history and
microphone-based tuning. Accounts support export, deletion, password changes and
optional verified email recovery. Turnstile and persistent rate limits protect
authentication and recovery endpoints. The paid PostgreSQL instance persists
account data. See LAUNCH.md for the staged deployment and explicit activation.

## Limitations
- Recovery without a verified email is not guaranteed.
- Security challenges, shared rate budgets and a free web instance may temporarily
  delay or block access. A process-local recovery queue is not durable.
- The tuner processes microphone input on-device.
- Backup and service retention periods apply to deleted records.
- Keep important records exported privately. Adult eligibility is self-attested.
