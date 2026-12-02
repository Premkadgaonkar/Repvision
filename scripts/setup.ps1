$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
function Check-Exit { if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" } }
python -m venv .venv
Check-Exit
& .\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
Check-Exit
$modelDir = Join-Path (Get-Location) 'backend/models'
New-Item -ItemType Directory -Force $modelDir | Out-Null
$modelFile = Join-Path $modelDir 'pose_landmarker_lite.task'
if (!(Test-Path $modelFile)) {
    Invoke-WebRequest 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' -OutFile "$modelFile.partial"
    & .\.venv\Scripts\python.exe -c "from mediapipe.tasks.python import BaseOptions; from mediapipe.tasks.python.vision import PoseLandmarker,PoseLandmarkerOptions; import sys; PoseLandmarker.create_from_options(PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=sys.argv[1]))).close()" "$modelFile.partial"
    Check-Exit
    Move-Item "$modelFile.partial" $modelFile
}
foreach ($project in @('frontend','showcase')) {
    Push-Location $project
    try {
        npm.cmd ci
        Check-Exit
    } finally {
        Pop-Location
    }
}
