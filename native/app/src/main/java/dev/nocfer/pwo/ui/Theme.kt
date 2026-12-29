package dev.nocfer.pwo.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MotionScheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.nocfer.pwo.R

/** The electric palette: lime on ink. Dark only, and never the wallpaper's colours. */
object Pwo {
    val Ink = Color(0xFF0B0C10)
    val Surface = Color(0xFF1C1F27)
    val Raised = Color(0xFF2A2E39)
    val Border = Color(0xFF3A3F4C)
    val Text = Color(0xFFF2F3F5)
    val Subtext = Color(0xFFA3A6B4)
    val Muted = Color(0xFF8A8D9A)
    val Lime = Color(0xFFC6F24E)
    val LimeTint = Color(0xFF222814)
    val Cyan = Color(0xFF56E0F0)
    val CyanTint = Color(0xFF22323B)
    val Amber = Color(0xFFFBBF24)
    val Green = Color(0xFF34D399)
    val GreenTint = Color(0xFF1E3132)
    val Rose = Color(0xFFFB7185)
    val RoseTint = Color(0xFF241317)
    /** None to most, for the Consistency map. */
    val Heat = listOf(Raised, Color(0xFF246B45), Green, Lime)
}

// Every role is set, or Material's own purple-tinted greys show through somewhere.
private val colors = darkColorScheme(
    primary = Pwo.Lime, onPrimary = Pwo.Ink, primaryContainer = Pwo.LimeTint, onPrimaryContainer = Pwo.Lime, inversePrimary = Color(0xFF4A5626),
    secondary = Pwo.Lime, onSecondary = Pwo.Ink, secondaryContainer = Color(0xFF2D342B), onSecondaryContainer = Pwo.Lime,
    tertiary = Pwo.Cyan, onTertiary = Pwo.Ink, tertiaryContainer = Pwo.CyanTint, onTertiaryContainer = Pwo.Cyan,
    error = Pwo.Rose, onError = Pwo.Ink, errorContainer = Pwo.RoseTint, onErrorContainer = Pwo.Rose,
    background = Pwo.Ink, onBackground = Pwo.Text, surface = Pwo.Ink, onSurface = Pwo.Text,
    surfaceVariant = Pwo.Raised, onSurfaceVariant = Pwo.Subtext, surfaceTint = Pwo.Lime,
    inverseSurface = Pwo.Text, inverseOnSurface = Pwo.Ink, outline = Color(0xFF454B59), outlineVariant = Pwo.Border, scrim = Color.Black,
    surfaceDim = Pwo.Ink, surfaceBright = Pwo.Border, surfaceContainerLowest = Pwo.Ink, surfaceContainerLow = Pwo.Surface,
    surfaceContainer = Pwo.Surface, surfaceContainerHigh = Pwo.Surface, surfaceContainerHighest = Pwo.Raised
)

private val sans = FontFamily(
    Font(R.font.dm_sans_regular, FontWeight.Normal), Font(R.font.dm_sans_medium, FontWeight.Medium),
    Font(R.font.dm_sans_semibold, FontWeight.SemiBold), Font(R.font.dm_sans_bold, FontWeight.Bold)
)
private val grotesk = FontFamily(Font(R.font.space_grotesk_semibold, FontWeight.SemiBold), Font(R.font.space_grotesk_bold, FontWeight.Bold))

private fun sans(size: Int, line: Int, weight: FontWeight) = TextStyle(fontFamily = sans, fontSize = size.sp, lineHeight = line.sp, fontWeight = weight)

/** Space Grotesk for names and numbers. `tnum` keeps running clocks from jittering. */
private fun display(size: Int, line: Int, weight: FontWeight = FontWeight.Bold) =
    TextStyle(fontFamily = grotesk, fontSize = size.sp, lineHeight = line.sp, fontWeight = weight, letterSpacing = (-0.02 * size).sp, fontFeatureSettings = "tnum")

private val type = Typography(
    displayLarge = display(64, 68), displayMedium = display(48, 52), displaySmall = display(36, 42),
    headlineLarge = display(32, 38), headlineMedium = display(26, 32), headlineSmall = display(22, 28),
    titleLarge = display(20, 26, FontWeight.SemiBold), titleMedium = sans(17, 24, FontWeight.SemiBold), titleSmall = sans(15, 20, FontWeight.SemiBold),
    bodyLarge = sans(16, 24, FontWeight.Normal), bodyMedium = sans(14, 20, FontWeight.Normal), bodySmall = sans(13, 18, FontWeight.Medium),
    labelLarge = sans(15, 20, FontWeight.SemiBold), labelMedium = sans(13, 18, FontWeight.SemiBold), labelSmall = sans(12, 16, FontWeight.Medium)
)

/** Weights, reps and clocks in rows. */
val Numerals = display(17, 22, FontWeight.SemiBold)

private val shapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp), small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp), extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun PwoTheme(content: @Composable () -> Unit) =
    MaterialTheme(colorScheme = colors, motionScheme = MotionScheme.expressive(), shapes = shapes, typography = type, content = content)
