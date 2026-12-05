package com.iveditor.media
import java.io.File
fun main(args: Array<String>) {
    if (args.size == 6) {
        Mp3Arguments.arguments(File(args[0]), File(args[1]), args[2].toLong(), args[3].toLong(), args[4].toInt(), args[5].toInt()).forEach(::println)
        return
    }
    val input = File("input with spaces.media")
    val out = File("output with spaces.mp3")
    val flags = Mp3Arguments.arguments(input, out, 4123, 8765, 192, 2).toList()
    fun value(flag: String) = flags[flags.indexOf(flag) + 1]
    check(value("-ss") == "4.123")
    check(value("-t") == "4.642")
    check(value("-map") == "0:a:0")
    check(value("-c:a") == "libmp3lame")
    check(value("-b:a") == "192k")
    check(value("-ar") == "44100")
    check(value("-ac") == "2")
    check(value("-f") == "mp3")
    check(value("-i") == input.absolutePath && flags.last() == out.absolutePath)
    check(runCatching { Mp3Arguments.arguments(input, out, 10, 10, 192, 2) }.isFailure)
    check(runCatching { Mp3Arguments.arguments(input, out, 0, 10, 100, 2) }.isFailure)
    check(runCatching { Mp3Arguments.arguments(input, out, 0, 10, 192, 3) }.isFailure)
    println("12/12 MP3 encoder argument assertions passed.")
}
