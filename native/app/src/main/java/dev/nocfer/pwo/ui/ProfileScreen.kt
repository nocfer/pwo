package dev.nocfer.pwo.ui

import android.content.Intent
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.domain.count
import dev.nocfer.pwo.domain.initials
import dev.nocfer.pwo.workout.RestAlerts
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun ProfileScreen(nav: Nav) {
    val app = rememberApp()
    val context = LocalContext.current
    val scan = rememberScanner(nav)
    var naming by remember { mutableStateOf(false) }
    var haptics by remember { mutableStateOf(app.prefs.getBoolean("haptics", true)) }
    val backup = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) nav.save({ nav.say("Backup saved") }) {
            val text = app.store.backup(System.currentTimeMillis())
            // "wt" empties a file being replaced, or a shorter backup would leave the old one's tail.
            withContext(Dispatchers.IO) { (context.contentResolver.openOutputStream(uri, "wt") ?: error("Couldn't open that file")).use { it.write(text.toByteArray()) } }
        }
    }
    val restore = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) nav.save {
            val text = withContext(Dispatchers.IO) { (context.contentResolver.openInputStream(uri) ?: error("Couldn't open that file")).use { it.readBytes().decodeToString() } }
            val added = app.store.restore(text)
            nav.say(if (added.logs.isEmpty() && added.programs.isEmpty() && added.exercises.isEmpty()) "Already up to date"
                else "Restored ${count(added.exercises.size, "exercise")}, ${count(added.programs.size, "program")} and ${count(added.logs.size, "workout")}")
        }
    }

    Screen("Profile", spacing = 16.dp) {
        item {
            Panel(onClick = { naming = true }) {
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
                    Box(Modifier.size(56.dp).clip(CircleShape).background(Pwo.LimeTint), Alignment.Center) { Text(initials(app.displayName), color = Pwo.Lime, style = MaterialTheme.typography.titleLarge) }
                    Text(app.displayName, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
                    Icon(Icons.Rounded.Edit, "Change name", tint = Pwo.Muted)
                }
            }
        }
        item {
            Group("Workout") {
                GroupedRow(0, 2, "Rest alert", subtitle = "Sound, vibration and volume", leading = { IconTile(Icons.Rounded.NotificationsActive, Pwo.Cyan) }, onClick = {
                    val intent = if (RestAlerts.canNotify(context)) Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_CHANNEL_ID, RestAlerts.REST_OVER) else Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    context.startActivity(intent.putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
                }, trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
                GroupedRow(1, 2, "Haptics", subtitle = "A tap you can feel on buttons and sets", leading = { IconTile(Icons.Rounded.Vibration, Pwo.Lime) },
                    trailing = { Switch(haptics, { haptics = it; app.prefs.edit().putBoolean("haptics", it).apply() }) })
            }
        }
        item {
            Group("Your data") {
                GroupedRow(0, 3, "Back up", subtitle = "Save everything but photos and videos to a file", leading = { IconTile(Icons.Rounded.Save, Pwo.Lime) }, onClick = { backup.launch("pwo-backup-${LocalDate.now()}.json") })
                GroupedRow(1, 3, "Restore a backup", subtitle = "Adds to what's here. Nothing is deleted.", leading = { IconTile(Icons.Rounded.SettingsBackupRestore, Pwo.Lime) }, onClick = { restore.launch(arrayOf("application/json", "text/*", "application/octet-stream")) })
                GroupedRow(2, 3, "Scan a program", subtitle = "From another phone's QR code", leading = { IconTile(Icons.Rounded.QrCodeScanner, Pwo.Lime) }, onClick = scan)
            }
        }
        item { Text("PWO ${context.packageManager.getPackageInfo(context.packageName, 0).versionName}. No account, no server. Your phone's own Google backup may include your training data.", color = Pwo.Muted, style = MaterialTheme.typography.bodySmall) }
        item { TextButton({ nav.open(CatalogueLicences) }) { Text("Exercise catalogue licences") } }
    }
    if (naming) {
        var name by remember { mutableStateOf(app.prefs.getString("displayName", "").orEmpty()) }
        AlertDialog({ naming = false }, title = { Text("Your name") }, text = { OutlinedTextField(name, { name = it.take(40) }, singleLine = true, placeholder = { Text("Athlete") }) },
            confirmButton = { TextButton({ app.displayName = name; naming = false }) { Text("Save") } }, dismissButton = { TextButton({ naming = false }) { Text("Cancel") } })
    }
}

@Composable
private fun Group(title: String, rows: @Composable ColumnScope.() -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
    GroupLabel(title)
    Spacer(Modifier.height(4.dp))
    rows()
}
