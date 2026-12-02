import jenkins.model.Jenkins

// JCasC Job DSL applies its generated jobs only after the DSL script returns.
// This hook runs after jobs have loaded, including on a fresh installation.
def releaseJob = Jenkins.get().getItemByFullName('job-search-assistant-release')
if (releaseJob != null && releaseJob.getSCMs().isEmpty() &&
    !releaseJob.isInQueue() && !releaseJob.isBuilding()) {
    println('Initializing GitHub branch discovery with a local check only')
    releaseJob.scheduleBuild2(0)
}
