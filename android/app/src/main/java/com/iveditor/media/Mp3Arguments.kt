package com.iveditor.media

import java.io.File

internal object Mp3Arguments {
    private fun seconds(ms: Long): String = "${ms / 1000}.${(ms % 1000).toString().padStart(3, '0')}"
    fun arguments(input: File, output: File, startMs: Long, endMs: Long, bitrate: Int, channels: Int): Array<String> {
        require(startMs >= 0 && endMs > startMs && endMs <= 86_400_000L)
        require(bitrate in listOf(128, 192, 256, 320) && channels in 1..2)
        return arrayOf("-hide_banner", "-loglevel", "error", "-stats", "-nostdin", "-y",
            "-protocol_whitelist", "file", "-i", input.absolutePath,
            "-ss", seconds(startMs), "-t", seconds(endMs - startMs),
            "-map", "0:a:0", "-vn", "-sn", "-dn", "-map_metadata", "-1", "-map_chapters", "-1",
            "-c:a", "libmp3lame", "-b:a", "${bitrate}k", "-ar", "44100", "-ac", channels.toString(),
            "-f", "mp3", output.absolutePath)
    }
}
