package com.tgmind.offlineai.data

import android.content.Context
import org.json.JSONArray
import java.io.File

data class CatalogModel(
    val id: String,
    val name: String,
    val family: String,
    val engine: String,
    val format: String,
    val repoId: String,
    val downloadUrl: String,
    val filename: String,
    val sizeGb: Double,
    val minRamGb: Int,
    val supportsVision: Boolean,
    val supportsMathSolver: Boolean,
    val requiresHfToken: Boolean,
    val description: String
)

object ModelCatalogRepository {
    fun loadCatalog(context: Context): List<CatalogModel> {
        val jsonText = context.assets.open("models_catalog.json").bufferedReader().use { it.readText() }
        val array = JSONArray(jsonText)
        val result = mutableListOf<CatalogModel>()
        for (i in 0 until array.length()) {
            val obj = array.getJSONObject(i)
            result.add(
                CatalogModel(
                    id = obj.getString("id"),
                    name = obj.getString("name"),
                    family = obj.getString("family"),
                    engine = obj.getString("engine"),
                    format = obj.getString("format"),
                    repoId = obj.getString("repoId"),
                    downloadUrl = obj.getString("downloadUrl"),
                    filename = obj.getString("filename"),
                    sizeGb = obj.getDouble("sizeGb"),
                    minRamGb = obj.getInt("minRamGb"),
                    supportsVision = obj.getBoolean("supportsVision"),
                    supportsMathSolver = obj.optBoolean("supportsMathSolver", false),
                    requiresHfToken = obj.getBoolean("requiresHfToken"),
                    description = obj.getString("description")
                )
            )
        }
        return result
    }

    fun getLocalModelFile(context: Context, model: CatalogModel): File {
        val dir = File(context.filesDir, "offline_models")
        if (!dir.exists()) dir.mkdirs()
        return File(dir, model.filename)
    }
}
