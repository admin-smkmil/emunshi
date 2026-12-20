# Certificate Discovery Report — e-Munshi Desktop

**Discovery date:** 2026-12-20 (Asia/Singapore)  
**Machine scope:** local Windows build machine, current user and local-machine personal stores  
**Result:** `CERTIFICATE_NOT_AVAILABLE`

## 1. Scope and method

Only these Windows certificate stores were inspected:

- `Cert:\CurrentUser\My`
- `Cert:\LocalMachine\My`

Each certificate's Enhanced Key Usage extension (`2.5.29.37`) was tested for the
Code Signing EKU OID `1.3.6.1.5.5.7.3.3`. For matching certificates the intended
report fields were subject, issuer, thumbprint, validity period, EKU, private-key
availability and chain trust.

No certificate private key was exported or displayed. No certificate password was
read or printed. No certificate was uploaded. No arbitrary drive search for key
files was performed. No certificate or credential was committed.

Discovery was repeated at the end of local remediation work to confirm the result
was unchanged after the negative certificate tests. Those tests create a disposable
self-signed PFX in memory/a temporary directory only for rejection testing; it is
removed immediately and is not imported into either machine store.

## 2. Observed results

Final repeat observation: 2026-12-20 20:55:51 (Asia/Singapore).

| Store | Certificates present | Certificates with Code Signing EKU `1.3.6.1.5.5.7.3.3` |
| --- | ---: | ---: |
| `Cert:\CurrentUser\My` | 16 | **0** |
| `Cert:\LocalMachine\My` | 0 | **0** |

### Matching certificate details

None. There are no matching certificates for which subject, issuer, thumbprint,
validity, private-key availability or chain status could be reported.

The repository owner subsequently reported executing the discovery command with
the same result: no Code Signing certificate in either `Cert:\CurrentUser\My` or
`Cert:\LocalMachine\My`. That independent confirmation agrees with the observation
above; the authorization status of the Minisign repository secrets does not imply
that an Authenticode certificate exists.

## 3. Classification

**`CERTIFICATE_NOT_AVAILABLE`**

There is no certificate with the Code Signing EKU in either in-scope store. It
follows that no locally available certificate can be classified as a trusted,
usable production Authenticode signing identity.

This is not a statement that the machine has zero certificates; it has 16
non-matching certificates in `CurrentUser\My`. They were intentionally not listed
because the requested discovery scope is Code Signing EKU certificates.

## 4. Consequence for the release pipeline

- The Authenticode credential gate fails closed when
  `AUTHENTICODE_PFX_BASE64`, `AUTHENTICODE_PFX_PASSWORD` or
  `AUTHENTICODE_EXPECTED_PUBLISHER` is missing.
- A self-signed certificate is not an acceptable substitute. The negative test
  helper certificate is explicitly test-only and is rejected as untrusted; it was
  never used to sign a release candidate.
- No trusted Authenticode-signed v1.0.1 artifact exists. A local unsigned v1.0.1
  build is retained only as build/metadata evidence and is not publishable.
- Trusted certificate provisioning is an owner action in
  [OWNER_ACTION_REQUIRED.md](OWNER_ACTION_REQUIRED.md).

## 5. Reproducible probe

The equivalent read-only classification logic is:

```powershell
$codeSigningEku = '1.3.6.1.5.5.7.3.3'
foreach ($store in 'Cert:\CurrentUser\My','Cert:\LocalMachine\My') {
  $all = @(Get-ChildItem -Path $store -ErrorAction SilentlyContinue)
  $matching = @($all | Where-Object {
    $eku = $_.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.37' }
    ($eku | ForEach-Object { $_.Format($false) }) -match [regex]::Escape($codeSigningEku)
  })
  [pscustomobject]@{ Store = $store; Total = $all.Count; Matching = $matching.Count }
}
```

This probe reads public certificate metadata only. Chain trust was not evaluated
because no certificate matched the required EKU.
