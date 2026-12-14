package com.salespunch360.mobile.account

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class DocumentSharingTest {
    @Test
    fun preparesPrivateOriginalPdfAndRenderablePngForTheShareChooser() = runBlocking {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val document = PdfDocument()
        val bytes = try {
            val page = document.startPage(PdfDocument.PageInfo.Builder(200, 120, 1).create())
            page.canvas.drawRect(10f, 10f, 100f, 50f, Paint().also { it.color = Color.BLACK })
            document.finishPage(page)
            ByteArrayOutputStream().also(document::writeTo).toByteArray()
        } finally {
            document.close()
        }
        val pdf = prepareDocumentShare(context, "INV-71", bytes, images = false).single()
        val image = prepareDocumentShare(context, "INV-71", bytes, images = true).single()
        try {
            assertEquals("INV-71.pdf", pdf.name)
            assertArrayEquals(bytes, pdf.readBytes())
            assertEquals("INV-71.png", image.name)
            assertTrue(pdf.canonicalPath.startsWith(context.cacheDir.canonicalPath + "/"))
            assertTrue(image.canonicalPath.startsWith(context.cacheDir.canonicalPath + "/"))
            val rendered = BitmapFactory.decodeFile(image.path)
            try {
                assertEquals(300, rendered.width)
                assertEquals(180, rendered.height)
                assertEquals(Color.BLACK, rendered.getPixel(30, 30))
            } finally {
                rendered.recycle()
            }
        } finally {
            pdf.parentFile?.deleteRecursively()
            image.parentFile?.deleteRecursively()
        }
    }
}
