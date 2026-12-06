package com.iveditor.media

import java.io.File
import java.nio.file.Files

fun main() {
    val dir=Files.createTempDirectory("iv-checkpoint-test").toFile()
    val a=listOf("crop", "aiUpscale")
    val b=listOf("crop", "aiBackground")
    var n=0
    fun test(name:String, block:()->Unit){ block(); n++; println("PASS $name") }
    try {
        val c=AiPhotoCheckpoint(dir,32)
        fun read(keys:List<String>)=c.restore(keys){it.readText()}
        test("empty cache"){check(read(a)==null)}
        test("exact history"){check(c.store(a){it.write("result".toByteArray())});check(read(a)==(2 to "result"))}
        test("suffix reuse"){check(read(a+"filter")== (2 to "result"))}
        test("undo before AI"){check(read(listOf("crop"))==null)}
        test("divergent history"){check(read(b)==null);check(read(a)!=null)}
        test("replacement"){check(c.store(b){it.write("new".toByteArray())});check(read(a)==null);check(read(b)==(2 to "new"));check(dir.listFiles()!!.size==1)}
        test("size limit"){check(!c.store(a){it.write(ByteArray(33))});check(read(b)!=null);check(dir.listFiles()!!.size==1)}
        test("write failure"){check(!c.store(a){throw java.io.IOException("test")});check(read(b)!=null);check(dir.listFiles()!!.size==1)}
        test("missing file"){dir.listFiles()!!.single().delete();check(read(b)==null)}
        test("decode failure"){check(c.store(a){it.write(1)});check(c.restore<String>(a){error("corrupt")}==null);check(dir.listFiles()!!.isEmpty())}
        test("snapshot key"){val m=a.toMutableList();check(c.store(m){it.write(1)});m[0]="changed";check(read(a)!=null);check(read(m)==null)}
        test("clear"){c.clear();check(read(a)==null);check(dir.listFiles()!!.isEmpty())}
        println("$n/12 checkpoint tests passed.")
    } finally {dir.deleteRecursively()}
}
