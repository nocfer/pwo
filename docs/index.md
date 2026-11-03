# PWO documentation

PWO is a local-only strength-training app. All data lives in the LocalStore on the
device; there is no server and no account.

- [Domain language](../CONTEXT.md): the terms the code and tickets use.
- [Architecture decisions](./adr/): why the app is shaped the way it is. Start with
  [ADR-0005](./adr/0005-local-only-there-is-no-backend.md).
- [Development guide](./development-guide.md): setup, scripts, testing, deployment.
- [Component kit](../components/ui/README.md): the shared UI primitives.
- [Active-workout surfaces](./active-workout-native.md): the mini-bar, Live Activity
  and Android notification for an in-flight Session.
- [Agent workflow](./agents/): issue tracker, triage labels and domain docs.
