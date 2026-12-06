package com.iveditor.media

/** ML Kit predefined classifier category indices; all bypasses classification. */
internal object ObjectBlurSelection {
    private val indices=mapOf("fashion" to 0,"home" to 1,"food" to 2,"places" to 3,"plants" to 4)
    data class Label(val index:Int,val confidence:Float)
    fun valid(category:String,confidence:Int)= (category=="all" || category in indices) && confidence in 0..100
    fun matches(category:String,confidence:Int,labels:List<Label>):Boolean {
        require(valid(category,confidence))
        if(category=="all")return true
        val index=indices.getValue(category)
        return labels.any { it.index==index && it.confidence.isFinite() && it.confidence in 0f..1f && it.confidence>=confidence/100f }
    }
}
