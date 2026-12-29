terraform {
    required_providers {
        kubernetes = {
            source = "hashicorp/kubernetes"
            version = "~> 3.6"
        }
    }
}

provider "kubernetes" {
    config_path = "~/.kube/config"
    config_context = "kind-streetwise"
}

resource "kubernetes_namespace_v1" "streetwise" {
    metadata {
        name = "streetwise-tf"
    }
}
