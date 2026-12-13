pluginManagement {
    repositories {
        google { content { excludeGroup("com.google.devtools.ksp") } }
        mavenCentral()
        gradlePluginPortal { content { excludeGroup("com.google.devtools.ksp") } }
    }
    resolutionStrategy {
        eachPlugin {
            // Resolve the pinned KSP implementation directly from Maven Central.
            // This avoids relying on the Gradle Plugin Portal marker artifact.
            if (requested.id.id == "com.google.devtools.ksp") {
                useModule("com.google.devtools.ksp:symbol-processing-gradle-plugin:${requested.version}")
            }
        }
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google { content { excludeGroup("com.google.devtools.ksp") } }
        mavenCentral()
    }
}
rootProject.name = "SalesPunch360"
include(":app")
