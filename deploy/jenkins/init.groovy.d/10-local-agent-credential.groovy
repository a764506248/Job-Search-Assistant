import com.cloudbees.jenkins.plugins.sshcredentials.impl.BasicSSHUserPrivateKey
import com.cloudbees.plugins.credentials.CredentialsScope
import com.cloudbees.plugins.credentials.SystemCredentialsProvider
import com.cloudbees.plugins.credentials.domains.Domain
import jenkins.model.Jenkins

// Manage only this bootstrap ID. A JCasC domainCredentials list would replace
// credentials users add later for GHCR and production deployment.
def store = SystemCredentialsProvider.getInstance().getStore()
def domain = Domain.global()
def credential = new BasicSSHUserPrivateKey(
    CredentialsScope.SYSTEM, 'local-builder-ssh', 'jenkins',
    new BasicSSHUserPrivateKey.DirectEntryPrivateKeySource(
        new File('/run/jsa-secrets/agent-key').text),
    '', 'Local Jenkins build node only')
def existing = store.getCredentials(domain).find { it.id == credential.id }
def saved = existing == null ? store.addCredentials(domain, credential) :
    store.updateCredentials(domain, existing, credential)
if (!saved) {
    throw new IllegalStateException('Could not configure the local build node credential')
}
def computer = Jenkins.get().getComputer('local-builder')
if (computer != null && !computer.isOnline()) {
    computer.connect(false)
}
