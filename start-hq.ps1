$env:TEMP = 'D:\temp'
$env:TMP = 'D:\temp'
$env:npm_config_cache = 'D:\npm-cache'
$env:PIP_CACHE_DIR = 'D:\pip-cache'
$env:PYTHONPATH = 'D:\python-libs'
Set-Location 'D:\ai-studio-hq-app'
Write-Host "Menjalankan AI Studio HQ di http://127.0.0.1:4173 ..."
node server/index.mjs
