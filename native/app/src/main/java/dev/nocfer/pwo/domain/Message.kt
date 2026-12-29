package dev.nocfer.pwo.domain

import android.content.res.Resources
import androidx.annotation.StringRes

/** Something to tell the user, put into words only where it is shown, so the domain needs no Context. */
class Message(@StringRes val id: Int, vararg val args: Any) {
    fun text(resources: Resources): String =
        resources.getString(id, *args.map { if (it is Message) it.text(resources) else it }.toTypedArray())
}

/** A failure the user is meant to read. */
open class UserError(val text: Message) : Exception()
