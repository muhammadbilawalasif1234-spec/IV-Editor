package com.iveditor.media

import android.content.Context
import android.opengl.GLES20
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram
import androidx.media3.effect.GlEffect
import androidx.media3.effect.GlShaderProgram

/** Region is normalized to the displayed, upright video (origin top-left). */
internal data class BlurPlan(val startUs: Long, val endUs: Long, val left: Float, val top: Float,
    val right: Float, val bottom: Float, val strength: Int) {
    init {
        require(startUs >= 0 && endUs > startUs && strength in 1..100)
        require(left >= 0f && top >= 0f && right <= 1f && bottom <= 1f && right > left && bottom > top)
    }
    fun activeAt(timeUs: Long) = timeUs >= startUs && timeUs < endUs
}

/** Two separable Gaussian passes; no sampling outside the selected region. */
@UnstableApi
internal class TimedRegionBlur(private val plan: BlurPlan, private val horizontal: Boolean) : GlEffect {
    override fun toGlShaderProgram(context: Context, useHdr: Boolean): GlShaderProgram =
        RegionShader(plan, horizontal, useHdr)
}

@UnstableApi
private class RegionShader(private val plan: BlurPlan, private val horizontal: Boolean, hdr: Boolean) : BaseGlShaderProgram(hdr, 1) {
    private val gl = try { GlProgram(VERTEX, FRAGMENT) } catch (e: GlUtil.GlException) { throw VideoFrameProcessingException(e) }
    init {
        gl.setBufferAttribute("aPosition", floatArrayOf(-1f,-1f, 1f,-1f, -1f,1f, 1f,1f), 2)
        // OpenGL texture y increases upwards; selection y increases downwards.
        gl.setFloatsUniform("uRegion", floatArrayOf(plan.left, 1f-plan.bottom, plan.right, 1f-plan.top))
    }
    override fun configure(inputWidth: Int, inputHeight: Int): Size {
        val radius = (0.002f + 0.045f * plan.strength / 100f) * minOf(inputWidth, inputHeight)
        val step = radius / 6f
        gl.setFloatsUniform("uStep", if (horizontal) floatArrayOf(step/inputWidth, 0f) else floatArrayOf(0f, step/inputHeight))
        gl.setFloatsUniform("uHalfPixel", floatArrayOf(0.5f/inputWidth, 0.5f/inputHeight))
        return Size(inputWidth, inputHeight)
    }
    override fun drawFrame(inputTexId: Int, presentationTimeUs: Long) {
        try {
            gl.use()
            gl.setSamplerTexIdUniform("uTexture", inputTexId, 0)
            gl.setFloatUniform("uActive", if (plan.activeAt(presentationTimeUs)) 1f else 0f)
            gl.bindAttributesAndUniforms()
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
            GlUtil.checkGlError()
        } catch (e: GlUtil.GlException) { throw VideoFrameProcessingException(e, presentationTimeUs) }
    }
    override fun release() {
        try { super.release() } finally {
            try { gl.delete() } catch (e: GlUtil.GlException) { throw VideoFrameProcessingException(e) }
        }
    }
    companion object {
        private const val VERTEX = """
            attribute vec2 aPosition;
            varying highp vec2 vUv;
            void main() {
                gl_Position = vec4(aPosition, 0.0, 1.0);
                vUv = aPosition * 0.5 + 0.5;
            }
        """
        private const val FRAGMENT = """
            precision highp float;
            varying highp vec2 vUv;
            uniform sampler2D uTexture;
            uniform vec4 uRegion;
            uniform vec2 uStep;
            uniform vec2 uHalfPixel;
            uniform float uActive;
            void main() {
                if (uActive < 0.5 || vUv.x < uRegion.x || vUv.y < uRegion.y || vUv.x > uRegion.z || vUv.y > uRegion.w) {
                    gl_FragColor = texture2D(uTexture, vUv);
                    return;
                }
                vec2 mid = (uRegion.xy + uRegion.zw) * 0.5;
                vec2 lo = min(mid, uRegion.xy + uHalfPixel);
                vec2 hi = max(mid, uRegion.zw - uHalfPixel);
                vec4 total = vec4(0.0);
                float weights = 0.0;
                for (int i = -6; i <= 6; i++) {
                    float k = float(i);
                    float w = exp(-k*k/8.0);
                    total += texture2D(uTexture, clamp(vUv + k*uStep, lo, hi)) * w;
                    weights += w;
                }
                gl_FragColor = total / weights;
            }
        """
    }
}
