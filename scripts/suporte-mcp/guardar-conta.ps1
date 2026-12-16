<#
  guardar-conta.ps1 — grava a credencial da conta Suporte para o MCP «gestao-suporte».

  A senha é cifrada com DPAPI (ConvertFrom-SecureString): só ESTE usuário do
  Windows, NESTA máquina, consegue abrir. Nada é impresso.

  Uso (pede a senha sem mostrar):
    powershell -File scripts\suporte-mcp\guardar-conta.ps1 -Operador "Cleber"

  Ou com a senha chegando pela entrada padrão (sem eco, para automação):
    <gerador de senha> | powershell -File scripts\suporte-mcp\guardar-conta.ps1 -SenhaPelaEntrada

  A anon key é pública (vai no site); vem do .env.local quando não é passada.
#>
param(
  [string]$Email = 'suporte@interno.sistema',
  [string]$Url = 'https://gestaodeacordos.bookplay.com.br',
  [string]$AnonKey = '',
  [string]$Operador = 'Cleber',
  [switch]$SenhaPelaEntrada
)
$ErrorActionPreference = 'Stop'

if (-not $AnonKey) {
  $envLocal = Join-Path $PSScriptRoot '..\..\.env.local'
  if (Test-Path $envLocal) {
    $linha = Get-Content $envLocal | Where-Object { $_ -match '^VITE_SUPABASE_ANON_KEY=' } | Select-Object -First 1
    if ($linha) { $AnonKey = ($linha -replace '^VITE_SUPABASE_ANON_KEY=', '').Trim().Trim('"') }
  }
}
if (-not $AnonKey) { throw 'Sem anon key: passe -AnonKey ou tenha VITE_SUPABASE_ANON_KEY no .env.local.' }

if ($SenhaPelaEntrada) {
  $texto = [Console]::In.ReadToEnd().Trim()
  if (-not $texto) { throw 'Senha vazia na entrada.' }
  $segura = ConvertTo-SecureString $texto -AsPlainText -Force
  Remove-Variable texto
} else {
  $segura = Read-Host -AsSecureString 'Senha da conta Suporte'
}

$pasta = Join-Path $env:USERPROFILE '.gestao-suporte'
New-Item -ItemType Directory -Force -Path $pasta | Out-Null

$conta = [ordered]@{
  url         = $Url
  anon_key    = $AnonKey
  email       = $Email
  operador    = $Operador
  senha_dpapi = ($segura | ConvertFrom-SecureString)
  gravado_em  = (Get-Date).ToString('s')
}
$arquivo = Join-Path $pasta 'conta.json'
($conta | ConvertTo-Json) | Out-File -FilePath $arquivo -Encoding utf8

# Só o dono do perfil do Windows lê a pasta.
icacls $pasta /inheritance:r /grant:r "$($env:USERNAME):(OI)(CI)F" | Out-Null

Write-Output "Credencial gravada em $arquivo (cifrada para $env:USERNAME)."
