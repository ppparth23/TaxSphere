package com.taxsphere.rulesengine;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized runtime configuration for the local Node.js rules-engine adapter.
 */
@ConfigurationProperties(prefix = "taxsphere.rules-engine.node")
public class RulesEngineProperties {

    private String executable = "node";
    private String adapterScript = "node-adapter/tax-engine-adapter.mjs";
    private String engineScript = "../TaxSphere/src/utils/indianTaxEngine.ts";
    private long timeoutMs = 5000;

    public String getExecutable() {
        return executable;
    }

    public void setExecutable(String executable) {
        this.executable = executable;
    }

    public String getAdapterScript() {
        return adapterScript;
    }

    public void setAdapterScript(String adapterScript) {
        this.adapterScript = adapterScript;
    }

    public String getEngineScript() {
        return engineScript;
    }

    public void setEngineScript(String engineScript) {
        this.engineScript = engineScript;
    }

    public long getTimeoutMs() {
        return timeoutMs;
    }

    public void setTimeoutMs(long timeoutMs) {
        this.timeoutMs = timeoutMs;
    }
}
