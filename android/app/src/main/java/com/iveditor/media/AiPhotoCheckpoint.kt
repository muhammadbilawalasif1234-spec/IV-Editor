package com.iveditor.media

import java.io.File
import java.io.OutputStream

/** One private, bounded checkpoint per editing session. Call only on its owning worker. */
internal class AiPhotoCheckpoint(private val directory: File, private val maxBytes: Long = 64L * 1024 * 1024) {
    private data class Entry(val prefix: List<String>, val file: File)
    private var entry: Entry? = null

    fun <T: Any> restore(operations: List<String>, decode: (File) -> T): Pair<Int,T>? {
        val saved = entry ?: return null
        if (saved.prefix.size > operations.size || saved.prefix.indices.any { saved.prefix[it] != operations[it] }) return null
        return try {
            check(saved.file.isFile && saved.file.length() in 1..maxBytes)
            saved.prefix.size to decode(saved.file)
        } catch (_: Exception) {
            clear()
            null // Cache is optional; replay the original on a miss or corrupt file.
        }
    }

    fun store(prefix: List<String>, encode: (OutputStream) -> Unit): Boolean {
        require(prefix.isNotEmpty())
        var temporary: File? = null
        try {
            val file = File.createTempFile("ai-checkpoint-", ".png", directory)
            temporary = file
            file.outputStream().buffered().use(encode)
            if (file.length() !in 1..maxBytes) return false
            val old = entry
            entry = Entry(prefix.toList(), file)
            temporary = null
            old?.file?.delete()
            return true
        } catch (_: Exception) {
            return false
        } finally { temporary?.delete() }
    }

    fun clear() { entry?.file?.delete(); entry = null }
}
