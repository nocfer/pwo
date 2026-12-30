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
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.Message
import dev.nocfer.pwo.domain.UserError
import dev.nocfer.pwo.domain.initials
import dev.nocfer.pwo.workout.RestAlerts
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun ProfileScreen(nav: Nav) {
    val app = rememberApp()
    val context = LocalContext.current
    val res = LocalResources.current
    val scan = rememberScanner(nav)
    var naming by remember { mutableStateOf(false) }
    var haptics by remember { mutableStateOf(app.prefs.getBoolean("haptics", true)) }
    val backup = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) nav.save({ nav.say(Message(R.string.library_backup_saved)) }) {
            val text = app.store.backup(System.currentTimeMillis())
            // "wt" empties a file being replaced, or a shorter backup would leave the old one's tail.
            withContext(Dispatchers.IO) { (context.contentResolver.openOutputStream(uri, "wt") ?: throw UserError(Message(R.string.library_cant_open_file))).use { it.write(text.toByteArray()) } }
        }
    }
    val restore = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) nav.save {
            val text = withContext(Dispatchers.IO) { (context.contentResolver.openInputStream(uri) ?: throw UserError(Message(R.string.library_cant_open_file))).use { it.readBytes().decodeToString() } }
            val added = app.store.restore(text)
            nav.say(if (added.logs.isEmpty() && added.programs.isEmpty() && added.exercises.isEmpty()) res.getString(R.string.library_up_to_date)
                else res.getString(R.string.library_restored, res.count(R.plurals.exercises, added.exercises.size), res.count(R.plurals.programs, added.programs.size), res.count(R.plurals.workouts, added.logs.size)))
        }
    }

    Screen(stringResource(R.string.library_profile), spacing = 16.dp) {
        item {
            Panel(onClick = { naming = true }) {
                Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp), Alignment.CenterVertically) {
                    Box(Modifier.size(56.dp).clip(CircleShape).background(Pwo.LimeTint), Alignment.Center) {
                        if (app.displayName.isEmpty()) Icon(Icons.Rounded.Person, null, tint = Pwo.Lime) else Text(initials(app.displayName), color = Pwo.Lime, style = MaterialTheme.typography.titleLarge)
                    }
                    Text(app.displayName.ifEmpty { stringResource(R.string.library_add_name) }, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
                    Icon(Icons.Rounded.Edit, if (app.displayName.isEmpty()) null else stringResource(R.string.library_change_name), tint = Pwo.Muted)
                }
            }
        }
        item {
            Group(stringResource(R.string.library_workout)) {
                GroupedRow(0, 2, stringResource(R.string.library_rest_alert), subtitle = stringResource(R.string.library_rest_alert_hint), leading = { IconTile(Icons.Rounded.NotificationsActive, Pwo.Cyan) }, onClick = {
                    val intent = if (RestAlerts.canNotify(context)) Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_CHANNEL_ID, RestAlerts.REST_OVER) else Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    context.startActivity(intent.putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName))
                }, trailing = { Icon(Icons.Rounded.ChevronRight, null, tint = Pwo.Muted) })
                GroupedRow(1, 2, stringResource(R.string.library_haptics), subtitle = stringResource(R.string.library_haptics_hint), leading = { IconTile(Icons.Rounded.Vibration, Pwo.Lime) },
                    trailing = { Switch(haptics, { haptics = it; app.prefs.edit().putBoolean("haptics", it).apply() }) })
            }
        }
        item {
            Group(stringResource(R.string.library_your_data)) {
                GroupedRow(0, 3, stringResource(R.string.library_back_up), subtitle = stringResource(R.string.library_back_up_hint), leading = { IconTile(Icons.Rounded.Save, Pwo.Lime) }, onClick = { backup.launch("pwo-backup-${LocalDate.now()}.json") })
                GroupedRow(1, 3, stringResource(R.string.library_restore), subtitle = stringResource(R.string.library_restore_hint), leading = { IconTile(Icons.Rounded.SettingsBackupRestore, Pwo.Lime) }, onClick = { restore.launch(arrayOf("application/json", "text/*", "application/octet-stream")) })
                GroupedRow(2, 3, stringResource(R.string.library_scan_program), subtitle = stringResource(R.string.library_scan_hint), leading = { IconTile(Icons.Rounded.QrCodeScanner, Pwo.Lime) }, onClick = scan)
            }
        }
        item { Text(stringResource(R.string.library_about, context.packageManager.getPackageInfo(context.packageName, 0).versionName.orEmpty()), color = Pwo.Muted, style = MaterialTheme.typography.bodySmall) }
        item { TextButton({ nav.open(CatalogueLicences) }) { Text(stringResource(R.string.library_licences)) } }
    }
    if (naming) NameDialog { naming = false }
}

@Composable
fun NameDialog(onClose: () -> Unit) {
    val app = rememberApp()
    var name by remember { mutableStateOf(app.displayName) }
    AlertDialog(onClose, title = { Text(stringResource(R.string.library_your_name)) }, text = { OutlinedTextField(name, { name = it.take(40) }, singleLine = true) },
        confirmButton = { TextButton({ app.displayName = name; onClose() }) { Text(stringResource(R.string.save)) } }, dismissButton = { TextButton(onClose) { Text(stringResource(R.string.cancel)) } })
}

@Composable
private fun Group(title: String, rows: @Composable ColumnScope.() -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
    GroupLabel(title)
    Spacer(Modifier.height(4.dp))
    rows()
}
