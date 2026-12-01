$ErrorActionPreference = 'Stop'
$target = Join-Path ([System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))) '.certs'
New-Item -ItemType Directory -Force -Path $target | Out-Null
$certificates = Get-ChildItem Cert:\CurrentUser\Root, Cert:\LocalMachine\Root |
    Sort-Object Thumbprint -Unique | ForEach-Object {
        "-----BEGIN CERTIFICATE-----`n" +
        [Convert]::ToBase64String($_.RawData, [Base64FormattingOptions]::InsertLineBreaks) +
        "`n-----END CERTIFICATE-----"
    }
[System.IO.File]::WriteAllText((Join-Path $target 'host-ca.pem'), ($certificates -join "`n"), [System.Text.Encoding]::ASCII)
Write-Output 'Certificados raiz publicos exportados para .certs/host-ca.pem (nenhuma chave privada).'
