package com.iveditor.media

import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.security.MessageDigest

/** Bounded transfer shared by the downloader and JVM regression tests. */
internal object ModelTransfer {
    fun copy(input: InputStream, output: OutputStream, expected: Long, checkCancelled: () -> Unit, progress: (Long) -> Unit) {
        require(expected > 0)
        val buffer = ByteArray(64 * 1024)
        var copied = 0L
        while (true) {
            checkCancelled()
            val count = input.read(buffer)
            checkCancelled()
            if (count < 0) break
            require(count.toLong() <= expected - copied) { "Unexpected model download size." }
            output.write(buffer, 0, count)
            copied += count
            progress(copied)
        }
        require(copied == expected) { "Model download was interrupted. Please retry." }
    }

    fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val count = input.read(buffer)
                if (count < 0) break
                digest.update(buffer, 0, count)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it.toInt() and 255) }
    }
}
