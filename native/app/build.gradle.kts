plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
}

// Set only when releasing (nocfer/fdroid, .github/workflows/release-app.yml).
val version = providers.environmentVariable("APP_VERSION").orNull ?: "0.1"
val keystore = providers.environmentVariable("APP_KEYSTORE").orNull

android {
    namespace = "dev.nocfer.pwo"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }
    defaultConfig {
        applicationId = "dev.nocfer.pwo"
        minSdk = 33
        targetSdk = 36
        versionCode = version.split(".").map { it.toInt() }.let { it[0] * 10000 + it[1] * 100 + (it.getOrNull(2) ?: 0) }
        versionName = version
    }
    if (keystore != null) signingConfigs.create("release") {
        storeFile = file(keystore)
        keyAlias = providers.environmentVariable("APP_KEY_ALIAS").get()
        storePassword = providers.environmentVariable("APP_KEY_PASSWORD").get()
        keyPassword = storePassword
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            // Without the real key, a local build uses this computer's debug key: do not give it to anyone.
            signingConfig = signingConfigs.getByName(if (keystore != null) "release" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true }
    // Lists the languages in Android's own settings for the app.
    androidResources { generateLocaleConfig = true }
}

// Compose compares these by value, so what did not change in a Workout is not drawn again.
composeCompiler { stabilityConfigurationFiles.add(layout.projectDirectory.file("compose-stable.conf")) }

ksp { arg("room.schemaLocation", "$projectDir/schemas") }

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.compose.icons)
    implementation(libs.activity.compose)
    implementation(libs.lifecycle.compose)
    implementation(libs.core.ktx)
    implementation(libs.nav3.runtime)
    implementation(libs.nav3.ui)
    implementation(libs.room.runtime)
    ksp(libs.room.compiler)
    implementation(libs.serialization.json)
    implementation(libs.zxing)
    implementation(libs.code.scanner)
    testImplementation(libs.junit)
}
