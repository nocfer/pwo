package dev.nocfer.pwo

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.nocfer.pwo.ui.PwoTheme
import dev.nocfer.pwo.ui.Root
import dev.nocfer.pwo.workout.RestAlerts
import dev.nocfer.pwo.workout.ShownSet
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var openWorkout by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val bars = SystemBarStyle.dark(Color.TRANSPARENT)
        enableEdgeToEdge(bars, bars)
        if (savedInstanceState == null) onNewIntent(intent)
        setContent { PwoTheme { Root(openWorkout, onOpened = { openWorkout = false }) } }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        when (intent.action) {
            RestAlerts.OPEN_WORKOUT -> openWorkout = true
            RestAlerts.LOG_AND_FINISH -> app.scope.launch {
                app.workout.load().join()
                ShownSet.from(intent.data)?.let(app.workout::logSet)
                openWorkout = true
            }
        }
    }
}
