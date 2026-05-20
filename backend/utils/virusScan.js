const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
require("dotenv").config();

async function scanFileWithVirusTotal(filePath) {
    const apiKey = process.env.VIRUSTOTAL_API_KEY;
    if (!apiKey) throw new Error("VIRUSTOTAL_API_KEY is not set");

    const form = new FormData();
    form.append("file", fs.createReadStream(filePath));

    // Upload to VirusTotal
    const uploadRes = await axios.post(
        "https://www.virustotal.com/api/v3/files",
        form,
        { headers: { "x-apikey": apiKey, ...form.getHeaders() } }
    );

    const analysisId = uploadRes.data.data.id;

    // Poll until scan completes
    let result;
    while (true) {
        const res = await axios.get(
            `https://www.virustotal.com/api/v3/analyses/${analysisId}`,
            { headers: { "x-apikey": apiKey } }
        );
        if (res.data.data.attributes.status === "completed") {
            result = res.data.data.attributes.stats;
            break;
        }
        await new Promise(r => setTimeout(r, 3000));
    }

    // Decide safe or not
    if (result.malicious > 0 || result.suspicious > 0) {
        return false;
    }
    return true;
}

module.exports = { scanFileWithVirusTotal };
