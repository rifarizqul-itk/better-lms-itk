// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

package com.rifarizqul.betterlms.fileopener

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import java.util.concurrent.atomic.AtomicReference

internal object PendingDeepLinkStore {
    private val pendingUrl = AtomicReference<String?>(null)

    fun store(url: String?) {
        val clean = url?.trim()
        if (!clean.isNullOrEmpty()) {
            pendingUrl.set(clean)
        }
    }

    fun take(): String? = pendingUrl.getAndSet(null)
}

class SsoCallbackActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(incoming: Intent?) {
        PendingDeepLinkStore.store(incoming?.dataString)
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        if (launchIntent != null) {
            launchIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            )
            startActivity(launchIntent)
        }
        finish()
    }
}
