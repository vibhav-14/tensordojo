---
slug: gpu-machine-setup
title: "Setting up a GPU machine"
summary: "Rent a remote GPU, connect to it, install a compatible stack, prove that it works and keep it reproducible without paying for idle time."
estimated_minutes: 15
prerequisites: [gpu-architecture]
---

You have a model to try and no accelerator on your desk. Renting one takes a few minutes. Making it work, and making it work the same way next week, takes a little more care. This lesson walks through the steps in order. If you have no GPU at all, later lessons offer CPU or simulated paths, and the verification habits here still apply.

## Renting a machine

Cloud providers and GPU rental services charge by the hour. **On-demand** machines stay yours until you stop them. **Interruptible** or spot machines cost less but can be taken back with little warning, which suits work you can restart. Before choosing, check:

- the GPU model and memory, against the weights and KV cache you expect;
- the host's CPU, RAM and disk, since model files are large;
- where the machine is, because distance adds delay to your connection;
- what happens to your disk when you stop the machine.

That last point matters. Some providers keep the disk and charge for it while the machine is stopped. Others delete everything when you release it.

## Connecting with SSH keys

You connect over **SSH**. Use a key pair, not a password. Generate one on your own computer:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/gpu_rental
```

This creates a private key, which never leaves your computer, and a public key ending in `.pub`, which you give to the provider. Add an entry to `~/.ssh/config` so you can type a short name:

```
Host gpu-box
    HostName 203.0.113.20
    User ubuntu
    IdentityFile ~/.ssh/gpu_rental
    LocalForward 8000 localhost:8000
```

The address here is a documentation placeholder. `LocalForward` makes a service listening on port 8000 of the remote machine appear on your own port 8000, without exposing it to the internet. Many editors can also open a remote folder over the same connection, so you edit locally and run remotely. Start long jobs inside a terminal multiplexer such as `tmux`, so they survive a dropped connection.

## Driver, toolkit and framework

Three layers must agree. The **driver** runs on the host and talks to the GPU. The **toolkit** (for NVIDIA cards, CUDA) provides libraries and a compiler. The **framework**, such as PyTorch, is built against a particular toolkit version.

The rules of thumb are:

- a driver supports toolkit versions up to some maximum, so an old driver cannot run a much newer toolkit;
- a framework package is built for specific toolkit versions, and many packages bundle the toolkit's runtime libraries, so you mainly need a new enough driver;
- compiling custom kernels needs the full toolkit, including its compiler.

`nvidia-smi` prints the driver version and a CUDA version. That CUDA number is the newest the driver supports, not the toolkit installed. `nvcc --version` reports the installed compiler, if there is one. The framework reports the toolkit it was built with. Invented example: a driver that supports up to version 12, with a framework built for version 13, may fail at start-up with a "driver too old" error. Updating the driver, or installing a build for 12, fixes it.

```check
question: "Your framework package reports it was built with toolkit 12, and nvidia-smi shows CUDA Version 13. Is this necessarily a problem?"
choices:
  - "Yes, the two numbers must be identical."
  - "No. The second number is the newest toolkit the driver supports, and it is newer than the framework needs."
  - "Yes, because the framework always uses the toolkit shown by nvidia-smi."
answer: 1
explanation: "A newer driver generally runs programs built with an older toolkit. The numbers measure different things, so they need not match, and the framework uses the libraries it was built with or ships with, not whatever nvidia-smi prints."
```

## Containers with GPU access

A **container** packages your operating system libraries, toolkit and framework, so the same setup runs on another machine. The GPU driver stays on the host; the image carries the libraries above it. With Docker and NVIDIA's container toolkit installed, you can ask for devices:

```bash
docker run --rm --gpus all your-image nvidia-smi
```

Here `your-image` stands for an image you have chosen or built. If `nvidia-smi` lists your GPU from inside the container, device access works. The host driver must still be new enough for the toolkit inside the image.

## Verify before you trust it

Run a smoke test that checks each layer in turn. This short script assumes PyTorch is installed:

```python
import torch

print(torch.__version__, torch.version.cuda)
assert torch.cuda.is_available(), "no GPU visible"
print(torch.cuda.get_device_name(0))

a = torch.randn(1000, 1000)
b = torch.randn(1000, 1000)
on_cpu = a @ b
on_gpu = (a.cuda() @ b.cuda()).cpu()
assert torch.allclose(on_cpu, on_gpu, atol=1e-2)
print("ok")
```

It checks that the framework sees the device and that a computation on the GPU matches the CPU within rounding. Floating point results rarely match bit for bit, so compare with a tolerance. Also note the memory in use reported by `nvidia-smi`, and check nobody else is using the card.

```check
question: "The smoke test compares GPU and CPU results with a tolerance rather than testing exact equality. Why?"
choices:
  - "Floating-point additions can be done in different orders on the two devices, giving slightly different rounding."
  - "The GPU is allowed to return wrong answers."
  - "The two calls use different random inputs."
answer: 0
explanation: "Both calls use the same matrices, so the inputs are identical. Parallel hardware adds terms in a different order, and floating-point addition is not associative, so small differences are normal. That is very different from permitting wrong answers: a large difference would still fail the test."
```

## Make it reproducible

A setup you cannot rebuild is one you cannot debug. Record:

- the GPU model and driver version;
- the container image, preferably by its digest (a hash of its exact contents) rather than a tag that can move;
- exact package versions in a lock file;
- the model name and revision you downloaded.

Keep these in version control next to your code. Put setup steps in a script, so a fresh machine needs one command rather than a memory of what you typed last time. Keep access tokens out of the repository and out of the image.

## When the check fails

Work from the bottom of the stack upwards, because each layer depends on the one below it.

1. Run `nvidia-smi` on the host. If it fails, the driver is missing or broken, and nothing above it can work.
2. Run it inside the container. If the host works and the container does not, look at the container toolkit and the flags that grant device access.
3. Ask the framework whether it sees a GPU. If the container sees the card but the framework does not, you may have installed a CPU-only package, or one that needs a newer driver.
4. Run the small computation. Errors about unsupported instructions or missing kernels usually mean the framework was not built for this GPU generation.

Change one thing at a time and write down what you saw. Reinstalling everything at once may fix the problem, but it teaches you nothing and often hides the cause until it returns. Check free disk space too: a half-downloaded model file can produce errors that look like a broken installation.

## Control the cost

A rented GPU bills while it is running, whether or not it works. At an invented 2 dollars an hour, a machine left running from Friday at 18:00 to Monday at 10:00, which is 64 hours, costs 128 dollars for nothing. Stop or release machines when you finish, set an automatic shutdown, and put a billing alert on your account. Copy results and code you care about off the machine before releasing it.

```check
question: "You stop a rented machine for the week but keep its disk. What should you check before assuming it now costs nothing?"
choices:
  - "Whether the provider charges for stored disk space while the machine is stopped."
  - "Whether the GPU is still warm."
  - "Whether the SSH key has a passphrase."
answer: 0
explanation: "Stopping compute often ends the hourly GPU charge, but storage can still be billed, depending on the provider. Temperature has nothing to do with billing, and a key passphrase protects access, not your account balance."
```

With a machine that works and can be rebuilt, you are ready to load your first model in the next module.

## Summary

- Check GPU memory, disk behaviour and price before renting, and connect with an SSH key.
- The driver, toolkit and framework versions must be compatible.
- A container carries the libraries; the driver stays on the host.
- Verify with a small computation compared against the CPU, within a tolerance.
- Pin versions, keep setup in a script, and stop machines you are not using.
