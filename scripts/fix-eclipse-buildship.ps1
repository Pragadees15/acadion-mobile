# PowerShell script to fix Eclipse Buildship configuration errors
# Run this script if you see "Missing Gradle project configuration" errors

Write-Host "Fixing Eclipse Buildship configuration errors..." -ForegroundColor Green

# List of React Native modules that need .settings folders
$modules = @(
    '@notifee\react-native\android',
    '@react-native-async-storage\async-storage\android', 
    '@react-native-community\datetimepicker\android',
    '@react-native-community\netinfo\android',
    '@react-native-cookies\cookies\android',
    '@react-native\gradle-plugin',
    '@react-native\gradle-plugin\react-native-gradle-plugin',
    '@react-native\gradle-plugin\settings-plugin',
    'react-native-background-fetch\android',
    'react-native-gesture-handler\android',
    'react-native-reanimated\android',
    'react-native-safe-area-context\android',
    'react-native-screens\android',
    'react-native-svg\android',
    'react-native-vector-icons\android'
)

# Eclipse buildship configuration content
$buildshipConfig = @'
arguments=
auto.sync=false
build.scans.enabled=false
connection.gradle.distribution=GRADLE_DISTRIBUTION(WRAPPER)
connection.project.dir=
eclipse.preferences.version=1
gradle.user.home=
java.home=
jvm.arguments=
offline.mode=false
override.workspace.settings=true
show.console.view=false
show.executions.view=false
'@

$fixedCount = 0

foreach ($module in $modules) {
    $modulePath = "node_modules\$module"
    $settingsPath = "$modulePath\.settings"
    $prefsFile = "$settingsPath\org.eclipse.buildship.core.prefs"
    
    if (Test-Path $modulePath) {
        # Create .settings directory
        New-Item -ItemType Directory -Force -Path $settingsPath | Out-Null
        
        # Create buildship configuration file
        $buildshipConfig | Out-File -FilePath $prefsFile -Encoding UTF8
        
        Write-Host "✅ Fixed: $module" -ForegroundColor Yellow
        $fixedCount++
    }
}

Write-Host "`n🎉 Fixed $fixedCount Eclipse Buildship configurations!" -ForegroundColor Green
Write-Host "You may need to reload your VS Code window for changes to take effect." -ForegroundColor Cyan
