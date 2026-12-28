package com.example.ui.components

import android.graphics.Bitmap
import android.util.Size
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import android.util.Log
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.util.concurrent.Executors

/**
 * Pemindai QR/barcode langsung menggunakan CameraX + ML Kit (offline di perangkat).
 * Membaca payload QR yang dibuat di Dashboard Web Tera Benteng maupun stiker barcode standar.
 */
@OptIn(ExperimentalGetImage::class)
@Composable
fun LiveQrScannerView(
    isScanningActive: Boolean,
    onCodeScanned: (String) -> Unit,
    modifier: Modifier = Modifier,
    hintText: String = "Arahkan kamera ke stiker QR",
    /** Gambar yang sedang terlihat saat kode terbaca. */
    onFrame: ((Bitmap) -> Unit)? = null
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val currentOnCodeScanned by rememberUpdatedState(onCodeScanned)
    val currentIsActive by rememberUpdatedState(isScanningActive)

    var torchEnabled by remember { mutableStateOf(false) }
    var hasTorch by remember { mutableStateOf(false) }
    var boundCamera by remember { mutableStateOf<Camera?>(null) }
    var lastScanTimeMs by remember { mutableLongStateOf(0L) }
    var lastScannedRaw by remember { mutableStateOf("") }

    val previewView = remember {
        PreviewView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
    }

    val analyzerExecutor = remember { Executors.newSingleThreadExecutor() }
    val barcodeScanner = remember {
        val options = BarcodeScannerOptions.Builder()
            .setBarcodeFormats(
                Barcode.FORMAT_QR_CODE,
                Barcode.FORMAT_CODE_128,
                Barcode.FORMAT_CODE_39,
                Barcode.FORMAT_EAN_13
            )
            .build()
        BarcodeScanning.getClient(options)
    }

    DisposableEffect(lifecycleOwner) {
        val providerFuture = ProcessCameraProvider.getInstance(context)
        var activeProvider: ProcessCameraProvider? = null
        var isDisposed = false

        providerFuture.addListener(
            {
                if (isDisposed) return@addListener
                runCatching {
                    val cameraProvider = providerFuture.get()
                    if (isDisposed) return@runCatching
                    activeProvider = cameraProvider

                    val preview = Preview.Builder().build().also {
                        it.surfaceProvider = previewView.surfaceProvider
                    }

                    val analysis = ImageAnalysis.Builder()
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        // Bawaannya 640x480, terlalu kasar untuk stiker kecil atau yang dipindai dari agak jauh.
                        .setResolutionSelector(
                            ResolutionSelector.Builder().setResolutionStrategy(
                                ResolutionStrategy(Size(1280, 960), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)
                            ).build()
                        )
                        .build()

                    analysis.setAnalyzer(analyzerExecutor) { imageProxy ->
                        if (isDisposed) {
                            runCatching { imageProxy.close() }
                            return@setAnalyzer
                        }
                        try {
                            val mediaImage = imageProxy.image
                            if (!currentIsActive || mediaImage == null) {
                                imageProxy.close()
                                return@setAnalyzer
                            }
                            val inputImage = InputImage.fromMediaImage(
                                mediaImage,
                                imageProxy.imageInfo.rotationDegrees
                            )
                            barcodeScanner.process(inputImage)
                                .addOnSuccessListener { barcodes ->
                                    val rawValue = barcodes
                                        .firstOrNull { !it.rawValue.isNullOrBlank() }
                                        ?.rawValue
                                        ?.trim()
                                    if (!rawValue.isNullOrBlank() && currentIsActive && !isDisposed) {
                                        val now = System.currentTimeMillis()
                                        val isDuplicateWithinWindow =
                                            rawValue == lastScannedRaw && (now - lastScanTimeMs) < 1_800L
                                        if (!isDuplicateWithinWindow) {
                                            lastScannedRaw = rawValue
                                            lastScanTimeMs = now
                                            ContextCompat.getMainExecutor(context).execute {
                                                onFrame?.let { show -> runCatching { previewView.bitmap }.getOrNull()?.let(show) }
                                                currentOnCodeScanned(rawValue)
                                            }
                                        }
                                    }
                                }
                                .addOnFailureListener { e ->
                                    Log.w("LiveQrScanner", "Barcode decode failed", e)
                                }
                                .addOnCompleteListener {
                                    runCatching { imageProxy.close() }
                                }
                        } catch (t: Throwable) {
                            Log.w("LiveQrScanner", "Analyzer error", t)
                            runCatching { imageProxy.close() }
                        }
                    }

                    cameraProvider.unbindAll()
                    val camera = cameraProvider.bindToLifecycle(
                        lifecycleOwner,
                        CameraSelector.DEFAULT_BACK_CAMERA,
                        preview,
                        analysis
                    )
                    boundCamera = camera
                    hasTorch = camera.cameraInfo.hasFlashUnit()
                }.onFailure { e ->
                    Log.e("LiveQrScanner", "Camera binding failed", e)
                }
            },
            ContextCompat.getMainExecutor(context)
        )

        onDispose {
            isDisposed = true
            runCatching {
                boundCamera?.cameraControl?.enableTorch(false)
                activeProvider?.unbindAll()
            }
            runCatching { barcodeScanner.close() }
            runCatching { analyzerExecutor.shutdown() }
        }
    }

    Box(modifier = modifier) {
        AndroidView(
            factory = { previewView },
            modifier = Modifier.fillMaxSize()
        )

        // Flat viewfinder target frame
        Box(
            modifier = Modifier
                .size(220.dp)
                .align(Alignment.Center)
                .border(
                    width = 3.dp,
                    color = if (isScanningActive) Color.White else MaterialTheme.colorScheme.secondary,
                    shape = RoundedCornerShape(8.dp)
                )
        )

        // Bottom caption box
        Box(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 12.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(Color(0xCC0D1B2E))
                .padding(horizontal = 12.dp, vertical = 8.dp)
        ) {
            Text(
                text = hintText,
                style = MaterialTheme.typography.labelSmall,
                color = Color.White
            )
        }

        // Torch toggle button (48.dp touch target)
        if (hasTorch) {
            IconButton(
                onClick = {
                    val next = !torchEnabled
                    torchEnabled = next
                    runCatching { boundCamera?.cameraControl?.enableTorch(next) }
                },
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(8.dp)
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(Color(0xCC0D1B2E))
                    .testTag("qr_scanner_torch_button")
            ) {
                Icon(
                    imageVector = if (torchEnabled) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff,
                    contentDescription = if (torchEnabled) "Matikan senter" else "Nyalakan senter",
                    tint = Color.White,
                    modifier = Modifier.size(20.dp)
                )
            }
        }
    }
}
