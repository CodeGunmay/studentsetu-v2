# StudentSetu v2

A campus app for Graphic Era students: find and share items, and form teams for
hackathons, PBL projects and study groups. Built with React, packaged for Android
with Capacitor, and backed by Supabase.

## Code history

StudentSetu v2 is a separate product from **StudentSetu**, the college PBL
(project-based learning) project. This repository does not contain code from
that project.

### The PBL project

- Repository: [CodeGunmay/studentsetu](https://github.com/CodeGunmay/studentsetu)
- Built as coursework by a three-person team: Gunmay Parganiha, Ishwar and Gaurav
- A C/C++ console app and a C++ server, made to demonstrate data structures and OOP
- Runs locally only, uses demo data, and was evaluated by faculty

### What v2 takes from the PBL project

| Item | How it is used here |
| --- | --- |
| Matching rules: fuzzy skill match, exchange circles, free-time overlap | As a reference for the logic only. The v2 code for these rules is written new for this repository. |

Nothing else from the PBL project is used: no source files, data or assets.

### What is new in v2

- **App:** a React app that began as Gunmay's own AI-assisted prototype (not part
  of the PBL project), then corrected and tested. Packaged for Android with Capacitor.
- **Backend:** Supabase (Postgres with row-level security), hosted in the Mumbai region.
- **Accounts:** OTP sign-up limited to college email addresses, an 18+ check,
  password reset and account deletion.
- **Team Up:** forming academic teams for hackathons, PBL projects and study groups.
- **Trust and safety:** report and block, moderation, posting limits.
- **Notifications and media:** push and email notifications, item photos.
- **Legal:** privacy policy, terms of use, and handling of personal data under
  India's Digital Personal Data Protection (DPDP) Act.

### Permissions

Ishwar and Gaurav co-wrote the PBL project. Their written permission is needed
before its matching rules are used as a reference here.

| Contributor | Written permission | Date |
| --- | --- | --- |
| Ishwar | Pending | |
| Gaurav | Pending | |

No code based on the PBL matching rules will be merged until both rows say
"Received".
