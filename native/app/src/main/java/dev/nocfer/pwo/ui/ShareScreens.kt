package dev.nocfer.pwo.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalResources
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.WriterException
import com.google.zxing.qrcode.QRCodeWriter
import dev.nocfer.pwo.R
import dev.nocfer.pwo.domain.*

/** Opens Google's scanner, which needs no camera permission, then the import preview. */
@Composable
fun rememberScanner(nav: Nav): () -> Unit {
    val context = LocalContext.current
    return remember(nav) {
        {
            GmsBarcodeScanning.getClient(context, GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).build()).startScan()
                .addOnSuccessListener { code ->
                    val text = code.rawValue.orEmpty()
                    try { decodeShare(text); nav.open(ProgramImport(text)) } catch (e: BackupError) { nav.say(e.text) }
                }
                .addOnFailureListener { nav.say(Message(R.string.library_no_scanner)) }
        }
    }
}

@Composable
fun ProgramShareScreen(id: String, nav: Nav) {
    val data = rememberData() ?: return
    val program = data.programs.find { it.id == id } ?: return
    val code = remember(program) {
        try { QRCodeWriter().encode(encodeShare(program, data.names), BarcodeFormat.QR_CODE, 0, 0, mapOf(EncodeHintType.MARGIN to 0, EncodeHintType.CHARACTER_SET to "UTF-8")) } catch (_: WriterException) { null }
    }
    Screen(stringResource(R.string.library_share_program), onBack = nav::back) {
        if (code == null) item { Empty(Icons.Rounded.QrCode, stringResource(R.string.library_qr_too_big), stringResource(R.string.library_qr_too_big_hint)) }
        else item {
            val label = stringResource(R.string.library_qr_for, program.name)
            Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(16.dp), Alignment.CenterHorizontally) {
                Surface(shape = MaterialTheme.shapes.extraLarge, color = Color.White) {
                    Canvas(Modifier.padding(24.dp).fillMaxWidth().aspectRatio(1f).semantics { contentDescription = label }) {
                        val cell = size.width / code.width
                        // A hair of overlap, or rounding leaves white seams between cells.
                        for (y in 0 until code.height) for (x in 0 until code.width) if (code[x, y]) drawRect(Color.Black, Offset(x * cell, y * cell), Size(cell + 0.5f, cell + 0.5f))
                    }
                }
                Text(program.name, style = MaterialTheme.typography.headlineSmall, textAlign = TextAlign.Center)
                Text(stringResource(R.string.library_qr_how), color = Pwo.Subtext, textAlign = TextAlign.Center)
            }
        }
    }
}

@Composable
fun ProgramImportScreen(code: String, nav: Nav) {
    val app = rememberApp()
    val data = rememberData() ?: return
    val program = remember(code) { try { decodeShare(code) } catch (_: BackupError) { null } }
    LaunchedEffect(program) { if (program == null) nav.back() }
    if (program == null) return
    val catalogue = rememberCatalogue()
    val missing = program.blocks.filter { b -> b.exerciseId !in data.exerciseById && data.exercises.none { it.name.equals(b.exerciseName, ignoreCase = true) } && catalogue?.get(b.exerciseId)?.let(data::own) == null }.distinctBy { it.exerciseName?.lowercase() }.size
    var saving by remember { mutableStateOf(false) }
    Screen(program.name, onBack = nav::back, bottomBar = {
        BigButton(stringResource(R.string.library_add_to_library), {
            saving = true
            nav.save(onEnd = { saving = false }) { nav.replace(ProgramDetail(app.store.importShared(program, app.catalogue.await(), System.currentTimeMillis()))) }
        }, Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp), Icons.Rounded.Add, enabled = !saving)
    }) {
        program.description?.let { item { Text(it, color = Pwo.Subtext) } }
        item { Text(LocalResources.current.size(program), color = Pwo.Subtext) }
        item { ProgramBlocks(program, data.exerciseById) }
        if (missing > 0) item { Text(pluralStringResource(R.plurals.library_not_owned, missing, missing), color = Pwo.Amber, style = MaterialTheme.typography.bodyMedium) }
    }
}
